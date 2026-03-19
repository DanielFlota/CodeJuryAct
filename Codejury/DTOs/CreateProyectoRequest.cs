using Microsoft.AspNetCore.Http;

namespace CodeJury.DTOs
{
    public class CreateProyectoRequest
    {
        public string? Nombre { get; set; }
        public string? Descripcion { get; set; }
        public string? Estado { get; set; }
        public string? RepositorioUrl { get; set; }
        public string? AutorId { get; set; }
        public string? Categoria { get; set; }
        public string? Equipo { get; set; } // Comma separated list from client
        public string? Tecnologias { get; set; } // Comma separated list from client
        public IFormFile? VideoFile { get; set; }
        public string? VideoUrl { get; set; }
        public IFormFile? VideoPreviewFile { get; set; }
        public string? VideoPreviewUrl { get; set; }
        public IFormFile? InformeFile { get; set; }
        public IFormFile? LogoFile { get; set; }
    }
}
