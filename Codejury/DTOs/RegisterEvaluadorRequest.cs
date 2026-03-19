namespace CodeJury.DTOs
{
    public class RegisterEvaluadorRequest
    {
        public string Nombre { get; set; } = string.Empty;
        public string Correo { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string Departamento { get; set; } = string.Empty;
    }
}
