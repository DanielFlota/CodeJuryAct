using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace CodeJury
{
    public class Evaluado
    {
        [BsonId]
        [BsonRepresentation(BsonType.ObjectId)]
        public string? Id { get; set; }
        
        public string? Nombre { get; set; }
        public string? Correo { get; set; }
        public string? Password { get; set; } // En producción, usar hash

        // Propiedad específica de Evaluado
        public string? Especialidad { get; set; }
    }
}
