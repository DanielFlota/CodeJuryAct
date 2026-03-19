using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using CodeJury;

namespace CodeJury.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class EvaluacionesController : ControllerBase
    {
        private readonly IMongoCollection<Evaluacion> _colEvaluaciones;
        private readonly IMongoCollection<Proyecto> _colProyectos;
        private readonly IMongoCollection<Evaluador> _colEvaluadores;

        public EvaluacionesController(IMongoDatabase database)
        {
            _colEvaluaciones = database.GetCollection<Evaluacion>("Evaluaciones");
            _colProyectos = database.GetCollection<Proyecto>("Proyectos");
            _colEvaluadores = database.GetCollection<Evaluador>("Evaluadores");
        }

        [HttpPost]
        public async Task<ActionResult<Evaluacion>> SubmitEvaluation([FromBody] SubmitEvaluacionRequest request)
        {
            // Verify Evaluador
            var evaluador = await _colEvaluadores.Find(e => e.Id == request.EvaluadorId).FirstOrDefaultAsync();
            if (evaluador == null) return BadRequest("Evaluador no encontrado.");

            // Verify Project
            var proyecto = await _colProyectos.Find(p => p.Id == request.ProyectoId).FirstOrDefaultAsync();
            if (proyecto == null) return NotFound("Proyecto no encontrado.");

            // Validate scores (1-10)
            if (request.CalidadCodigoPuntaje < 1 || request.CalidadCodigoPuntaje > 10 ||
                request.FuncionalidadPuntaje < 1 || request.FuncionalidadPuntaje > 10 ||
                request.UxUiPuntaje < 1 || request.UxUiPuntaje > 10)
            {
                return BadRequest("Los puntajes deben ser entre 1 y 10.");
            }

            var eval = new Evaluacion
            {
                ProyectoId = request.ProyectoId,
                ProyectoNombre = proyecto.Nombre,
                EvaluadorId = request.EvaluadorId,
                EvaluadoId = proyecto.AutorId,
                VersionProyectoEvaluada = proyecto.VersionActual,
                TiempoInspeccionSegundos = 120, // Simulated or passed from client
                CalidadCodigo = new CriterioEvaluacion { Puntaje = request.CalidadCodigoPuntaje, Justificacion = request.CalidadCodigoJustificacion },
                Funcionalidad = new CriterioEvaluacion { Puntaje = request.FuncionalidadPuntaje, Justificacion = request.FuncionalidadJustificacion },
                UxUi = new CriterioEvaluacion { Puntaje = request.UxUiPuntaje, Justificacion = request.UxUiJustificacion },
                Finalizado = true
            };

            await _colEvaluaciones.InsertOneAsync(eval);

            // Update Project Averages
            double n = proyecto.TotalEvaluaciones;
            double pCod = request.CalidadCodigoPuntaje;
            double pFunc = request.FuncionalidadPuntaje;
            double pUx = request.UxUiPuntaje;

            double newAvgCod = proyecto.PromedioCalidadCodigo + ((pCod - proyecto.PromedioCalidadCodigo) / (n + 1));
            double newAvgFunc = proyecto.PromedioFuncionalidad + ((pFunc - proyecto.PromedioFuncionalidad) / (n + 1));
            double newAvgUx = proyecto.PromedioUxUi + ((pUx - proyecto.PromedioUxUi) / (n + 1));

            var update = Builders<Proyecto>.Update
                .Inc(p => p.TotalEvaluaciones, 1)
                .Set(p => p.PromedioCalidadCodigo, newAvgCod)
                .Set(p => p.PromedioFuncionalidad, newAvgFunc)
                .Set(p => p.PromedioUxUi, newAvgUx)
                .Set(p => p.Estado, "calificado"); // ✅ FIX: marcar el proyecto como calificado

            await _colProyectos.UpdateOneAsync(p => p.Id == request.ProyectoId, update);

            return CreatedAtAction(nameof(GetById), new { id = eval.Id }, eval);
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<Evaluacion>> GetById(string id)
        {
            var eval = await _colEvaluaciones.Find(e => e.Id == id).FirstOrDefaultAsync();
            if (eval == null) return NotFound();
            return Ok(eval);
        }

        [HttpGet("evaluador/{evaluadorId}")]
        public async Task<ActionResult<List<Evaluacion>>> GetByEvaluadorId(string evaluadorId)
        {
            var evaluaciones = await _colEvaluaciones.Find(e => e.EvaluadorId == evaluadorId).ToListAsync();
            return Ok(evaluaciones);
        }

        // ✅ NUEVO: permite al evaluado ver las evaluaciones de su proyecto
        [HttpGet("proyecto/{proyectoId}")]
        public async Task<ActionResult<List<Evaluacion>>> GetByProyectoId(string proyectoId)
        {
            var evaluaciones = await _colEvaluaciones.Find(e => e.ProyectoId == proyectoId).ToListAsync();
            return Ok(evaluaciones);
        }
    }

    public class SubmitEvaluacionRequest
    {
        public string ProyectoId { get; set; }
        public string EvaluadorId { get; set; }
        
        public int CalidadCodigoPuntaje { get; set; }
        public string CalidadCodigoJustificacion { get; set; }

        public int FuncionalidadPuntaje { get; set; }
        public string FuncionalidadJustificacion { get; set; }

        public int UxUiPuntaje { get; set; }
        public string UxUiJustificacion { get; set; }
    }
}
