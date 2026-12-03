interface ErrorProps{
    message: string
}

export function LoadingState(){
    return <p>Iniciando e desconbrindo o IP do servidor...</p>
}

export function ErrorState({ message }: ErrorProps){
    return <p style={{ color: "#f38ba8", fontWeight: "bold" }}>{message}</p>
}