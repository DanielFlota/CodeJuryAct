using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace CodeJury
{
    public class Evaluador
    {
        [BsonId]
        [BsonRepresentation(BsonType.ObjectId)]
        public string? Id { get; set; }
        
        public string? Nombre { get; set; }
        public string? Correo { get; set; }
        public string? Password { get; set; } // En producción, usar hash
        
        // Propiedad específica de Evaluador
        public string? Departamento { get; set; }
    }
}
