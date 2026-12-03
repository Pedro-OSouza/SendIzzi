package com.administrator.sendizzi

import android.content.Context
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import org.json.JSONArray
import org.json.JSONObject
import java.io.DataOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

class MainActivity : TauriActivity() {
  private val prefsName = "sendizzi_android_diag"
  private val keyLogs = "logs"
  private val keyPendingFile = "pending_file"
  private var webViewRef: WebView? = null

  private val openDocumentLauncher =
    registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
      appendDiagLog("INFO", "OpenDocument result: ${uri?.toString() ?: "null"}")
      if (uri != null) {
        cacheSelectedFile(uri)
      }
    }

  override fun onCreate(savedInstanceState: Bundle?) {
    installCrashHandler()
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    appendDiagLog("INFO", "MainActivity.onCreate recreated=${savedInstanceState != null}")
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webViewRef = webView
    webView.addJavascriptInterface(AndroidBridge(), "SendIzziAndroid")
    appendDiagLog("INFO", "MainActivity.onWebViewCreate bridge attached")
  }

  override fun onLowMemory() {
    super.onLowMemory()
    appendDiagLog("WARN", "MainActivity.onLowMemory")
  }

  override fun onDestroy() {
    appendDiagLog("WARN", "MainActivity.onDestroy isFinishing=$isFinishing")
    super.onDestroy()
  }

  private fun installCrashHandler() {
    val previous = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
      val stack = throwable.stackTraceToString().take(1500)
      appendDiagLog("ERROR", "UncaughtException on ${thread.name}: ${throwable.message} | $stack")
      previous?.uncaughtException(thread, throwable)
    }
  }

  private fun appendDiagLog(level: String, message: String) {
    try {
      val prefs = getSharedPreferences(prefsName, Context.MODE_PRIVATE)
      val arr = JSONArray(prefs.getString(keyLogs, "[]") ?: "[]")
      val entry = JSONObject().apply {
        put("level", level)
        put("message", "[ANDROID] $message")
      }
      arr.put(entry)
      val trimmed = JSONArray()
      val start = maxOf(0, arr.length() - 50)
      for (i in start until arr.length()) {
        trimmed.put(arr.get(i))
      }
      prefs.edit().putString(keyLogs, trimmed.toString()).apply()
    } catch (_: Exception) {
    }
  }

  private fun cacheSelectedFile(uri: Uri) {
    Thread {
      try {
        var fileName = "arquivo_selecionado"
        var fileSize = -1L
        contentResolver.query(uri, null, null, null, null)?.use { cursor ->
          val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
          if (cursor.moveToFirst()) {
            if (nameIdx >= 0) fileName = cursor.getString(nameIdx) ?: fileName
            if (sizeIdx >= 0) fileSize = cursor.getLong(sizeIdx)
          }
        }

        val destFile = File(cacheDir, "pending_upload.bin")
        contentResolver.openInputStream(uri)?.use { input ->
          FileOutputStream(destFile).use { output ->
            input.copyTo(output)
          }
        } ?: throw IllegalStateException("Cannot open input stream for URI")

        if (fileSize < 0) {
          fileSize = destFile.length()
        }

        val meta = JSONObject().apply {
          put("name", fileName)
          put("size", fileSize)
          put("path", destFile.absolutePath)
        }
        getSharedPreferences(prefsName, Context.MODE_PRIVATE)
          .edit()
          .putString(keyPendingFile, meta.toString())
          .apply()

        appendDiagLog("INFO", "Cached selected file: $fileName ($fileSize bytes)")
        runOnUiThread {
          webViewRef?.evaluateJavascript(
            "window.__onAndroidFileSelected && window.__onAndroidFileSelected();",
            null
          )
        }
      } catch (e: Exception) {
        appendDiagLog("ERROR", "Failed to cache picked file: ${e.message}")
      }
    }.start()
  }

  inner class AndroidBridge {
    @JavascriptInterface
    fun pickFile() {
      appendDiagLog("INFO", "Bridge.pickFile invoked")
      runOnUiThread {
        openDocumentLauncher.launch(arrayOf("*/*"))
      }
    }

    @JavascriptInterface
    fun getPendingFile(): String? {
      return getSharedPreferences(prefsName, Context.MODE_PRIVATE)
        .getString(keyPendingFile, null)
    }

    @JavascriptInterface
    fun clearPendingFile() {
      getSharedPreferences(prefsName, Context.MODE_PRIVATE)
        .edit()
        .remove(keyPendingFile)
        .apply()
      File(cacheDir, "pending_upload.bin").delete()
    }

    @JavascriptInterface
    fun consumeDiagLogs(): String {
      val prefs = getSharedPreferences(prefsName, Context.MODE_PRIVATE)
      val logs = prefs.getString(keyLogs, "[]") ?: "[]"
      prefs.edit().remove(keyLogs).apply()
      return logs
    }

    @JavascriptInterface
    fun uploadPendingFile(baseUrl: String, authToken: String) {
      Thread {
        val prefs = getSharedPreferences(prefsName, Context.MODE_PRIVATE)
        val rawMeta = prefs.getString(keyPendingFile, null)
        if (rawMeta == null) {
          notifyUploadResult(false, "Nenhum arquivo pendente encontrado.")
          return@Thread
        }

        try {
          val meta = JSONObject(rawMeta)
          val fileName = meta.getString("name")
          val file = File(meta.getString("path"))
          if (!file.exists()) {
            notifyUploadResult(false, "Arquivo temporário não encontrado.")
            return@Thread
          }

          val boundary = "----SendIzziBoundary${UUID.randomUUID()}"
          val url = URL("${baseUrl.trimEnd('/')}/upload")
          val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            doOutput = true
            useCaches = false
            setChunkedStreamingMode(64 * 1024)
            setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
            if (authToken.isNotBlank()) {
              setRequestProperty("Authorization", "Bearer ${authToken.trim()}")
            }
          }

          DataOutputStream(conn.outputStream).use { out ->
            val header = "--$boundary\r\n" +
              "Content-Disposition: form-data; name=\"file\"; filename=\"$fileName\"\r\n" +
              "Content-Type: application/octet-stream\r\n\r\n"
            out.write(header.toByteArray(Charsets.UTF_8))

            FileInputStream(file).use { input ->
              val buffer = ByteArray(64 * 1024)
              var read: Int
              while (input.read(buffer).also { read = it } != -1) {
                out.write(buffer, 0, read)
              }
            }

            out.writeBytes("\r\n--$boundary--\r\n")
            out.flush()
          }

          val status = conn.responseCode
          val body = (if (status in 200..299) conn.inputStream else conn.errorStream)
            ?.bufferedReader()?.readText() ?: ""

          if (status in 200..299) {
            clearPendingFile()
            appendDiagLog("INFO", "Native upload succeeded: $fileName ($status)")
            notifyUploadResult(true, body.ifBlank { "Arquivo '$fileName' enviado com sucesso!" })
          } else if (status == 401) {
            appendDiagLog("ERROR", "Native upload unauthorized (401)")
            notifyUploadResult(false, "Token inválido ou expirado. Escaneie o QR Code novamente.")
          } else {
            appendDiagLog("ERROR", "Native upload HTTP $status: $body")
            notifyUploadResult(false, body.ifBlank { "Erro no servidor: $status" })
          }
        } catch (e: Exception) {
          appendDiagLog("ERROR", "Native upload exception: ${e.message}")
          notifyUploadResult(false, e.message ?: "Erro ao enviar arquivo.")
        }
      }.start()
    }

    private fun notifyUploadResult(success: Boolean, message: String) {
      val safeMsg = JSONObject.quote(message)
      runOnUiThread {
        webViewRef?.evaluateJavascript(
          "window.__onAndroidUploadResult && window.__onAndroidUploadResult($success, $safeMsg);",
          null
        )
      }
    }
  }
}
