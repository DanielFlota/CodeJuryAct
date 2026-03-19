namespace CodeJury.DTOs
{
    public class RegisterEvaluadoRequest
    {
        public string Nombre { get; set; } = string.Empty;
        public string Correo { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string Especialidad { get; set; } = string.Empty;
    }
}
