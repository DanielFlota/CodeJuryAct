using CodeJury;

namespace CodeJury.DTOs
{
    public class ProyectoResponse : Proyecto
    {
        public string? VideoUrl { get; set; }
        public string? InformeUrl { get; set; }
        public string? LogoUrl { get; set; }
        public string? VideoPreviewUrl { get; set; }
    }
}
