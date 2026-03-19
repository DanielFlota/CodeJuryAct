using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using MongoDB.Bson;
using CodeJury;
using System.Text;
using Microsoft.AspNetCore.Http;
using MongoDB.Driver.GridFS;
using CodeJury.DTOs;
using System.IO;

namespace CodeJury.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ProyectosController : ControllerBase
    {
        private readonly IMongoCollection<Proyecto> _colProyectos;
        private readonly IMongoCollection<Evaluado> _colEvaluados;
        private readonly MongoDB.Driver.GridFS.GridFSBucket _gridFS;
        private readonly CloudinaryService _cloudinary;

        public ProyectosController(IMongoDatabase database, CloudinaryService cloudinary)
        {
            _colProyectos = database.GetCollection<Proyecto>("Proyectos");
            _colEvaluados = database.GetCollection<Evaluado>("Evaluados");
            _gridFS = new MongoDB.Driver.GridFS.GridFSBucket(database);
            _cloudinary = cloudinary;
        }

        [HttpGet]
        public async Task<ActionResult<List<ProyectoResponse>>> GetAll(
            [FromQuery] string? autorId,
            [FromQuery] string? estadoAprobacion)
        {
            try
            {
                var filterBuilder = Builders<Proyecto>.Filter;
                var filters = new List<FilterDefinition<Proyecto>>();

                if (!string.IsNullOrEmpty(autorId))
                {
                    filters.Add(filterBuilder.Eq(p => p.AutorId, autorId));
                }

                if (!string.IsNullOrEmpty(estadoAprobacion))
                {
                    if (estadoAprobacion.Equals("Activo", StringComparison.OrdinalIgnoreCase))
                    {
                        filters.Add(filterBuilder.Or(
                            filterBuilder.Eq(p => p.EstadoAprobacion, "Activo"),
                            filterBuilder.Eq(p => p.EstadoAprobacion, null),
                            filterBuilder.Exists(p => p.EstadoAprobacion, false)
                        ));
                    }
                    else
                    {
                        filters.Add(filterBuilder.Eq(p => p.EstadoAprobacion, estadoAprobacion));
                    }
                }

                var filter = filters.Count > 0
                    ? filterBuilder.And(filters)
                    : filterBuilder.Empty;

                var proyectos = await _colProyectos.Find(filter).ToListAsync();
                var response = proyectos.Select(p => MapToResponse(p)).ToList();
                return Ok(response);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message, stackTrace = ex.StackTrace, innerError = ex.InnerException?.Message });
            }
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<ProyectoResponse>> GetById(string id)
        {
            var proyecto = await _colProyectos.Find(p => p.Id == id).FirstOrDefaultAsync();
            if (proyecto == null) return NotFound();
            return Ok(MapToResponse(proyecto));
        }

        /// <summary>
        /// Returns Cloudinary signed params so the mobile app can upload files directly
        /// to Cloudinary without routing large files through this backend.
        /// </summary>
        [HttpGet("upload-signature/{resourceType}")]
        public ActionResult<Dictionary<string, string>> GetUploadSignature(string resourceType = "video")
        {
            var folder = resourceType == "image" ? "codejury/images" :
                         resourceType == "raw"   ? "codejury/documents" :
                                                   "codejury/videos";
            var sig = _cloudinary.GenerateUploadSignature(folder, resourceType);
            return Ok(sig);
        }

        [HttpPost]
        public async Task<ActionResult<Proyecto>> Create([FromForm] CreateProyectoRequest request)
        {
            // Verify Author exists
            var autor = await _colEvaluados.Find(e => e.Id == request.AutorId).FirstOrDefaultAsync();
            if (autor == null) return BadRequest("Autor (Evaluado) no encontrado.");

            // ── Upload files to Cloudinary (replaces GridFS) ──
            string? videoUrl = request.VideoUrl;
            if (request.VideoFile != null && request.VideoFile.Length > 0)
            {
                videoUrl = await _cloudinary.UploadVideoAsync(request.VideoFile);
            }

            string? videoPreviewUrl = request.VideoPreviewUrl;
            if (request.VideoPreviewFile != null && request.VideoPreviewFile.Length > 0)
            {
                videoPreviewUrl = await _cloudinary.UploadVideoAsync(request.VideoPreviewFile, "codejury/previews");
            }

            string? informeUrl = null;
            if (request.InformeFile != null && request.InformeFile.Length > 0)
            {
                informeUrl = await _cloudinary.UploadDocumentAsync(request.InformeFile);
            }

            string? logoUrl = null;
            if (request.LogoFile != null && request.LogoFile.Length > 0)
            {
                logoUrl = await _cloudinary.UploadImageAsync(request.LogoFile, "codejury/logos");
            }

            var proyecto = new Proyecto
            {
                Nombre = request.Nombre,
                Descripcion = request.Descripcion,
                Estado = request.Estado,
                AutorId = request.AutorId,
                Categoria = request.Categoria,
                Equipo = !string.IsNullOrWhiteSpace(request.Equipo) 
                            ? request.Equipo.Split(',').Select(e => e.Trim()).Where(e => !string.IsNullOrEmpty(e)).ToList() 
                            : new List<string>(),
                Tecnologias = !string.IsNullOrWhiteSpace(request.Tecnologias)
                            ? request.Tecnologias.Split(',').Select(t => t.Trim()).Where(t => !string.IsNullOrEmpty(t)).ToList()
                            : new List<string>(),
                RepositorioUrl = request.RepositorioUrl,
                EstadoAprobacion = "Pendiente",
                // No GridFS IDs for new uploads — URLs go directly to Cloudinary
                EvidenciasVideoIds = new List<string>(),
                EvidenciasVideoPreviewIds = new List<string>(),
                EvidenciasInformeIds = new List<string>(),
                EvidenciasLogoIds = new List<string>(),
                VideoUrlOriginal = videoUrl,
                VideoPreviewUrlOriginal = videoPreviewUrl,
                InformeUrlOriginal = informeUrl,
                LogoUrlOriginal = logoUrl
            };

            await _colProyectos.InsertOneAsync(proyecto);
            return CreatedAtAction(nameof(GetById), new { id = proyecto.Id }, MapToResponse(proyecto));
        }

        // --- UPDATE ENDPOINT ---

        [HttpPut("{id}")]
        public async Task<ActionResult<ProyectoResponse>> Update(string id, [FromForm] UpdateProyectoRequest request)
        {
            if (!ObjectId.TryParse(id, out _))
                return BadRequest("ID inválido.");

            var proyecto = await _colProyectos.Find(p => p.Id == id).FirstOrDefaultAsync();
            if (proyecto == null) return NotFound("Proyecto no encontrado.");

            var updateDef = Builders<Proyecto>.Update.Combine();
            var updates = new List<UpdateDefinition<Proyecto>>();

            // ── Text fields (only update if provided) ──
            if (!string.IsNullOrWhiteSpace(request.Nombre))
                updates.Add(Builders<Proyecto>.Update.Set(p => p.Nombre, request.Nombre.Trim()));

            if (!string.IsNullOrWhiteSpace(request.Descripcion))
                updates.Add(Builders<Proyecto>.Update.Set(p => p.Descripcion, request.Descripcion.Trim()));

            if (request.RepositorioUrl != null) // allow clearing
                updates.Add(Builders<Proyecto>.Update.Set(p => p.RepositorioUrl, request.RepositorioUrl.Trim()));

            if (!string.IsNullOrWhiteSpace(request.Categoria))
                updates.Add(Builders<Proyecto>.Update.Set(p => p.Categoria, request.Categoria.Trim()));

            if (request.Equipo != null) // allow clearing the team
            {
                var equipoList = string.IsNullOrWhiteSpace(request.Equipo)
                    ? new List<string>()
                    : request.Equipo.Split(',').Select(e => e.Trim()).Where(e => !string.IsNullOrEmpty(e)).ToList();
                updates.Add(Builders<Proyecto>.Update.Set(p => p.Equipo, equipoList));
            }

            if (request.Tecnologias != null) // allow clearing tech list
            {
                var tecList = string.IsNullOrWhiteSpace(request.Tecnologias)
                    ? new List<string>()
                    : request.Tecnologias.Split(',').Select(t => t.Trim()).Where(t => !string.IsNullOrEmpty(t)).ToList();
                updates.Add(Builders<Proyecto>.Update.Set(p => p.Tecnologias, tecList));
            }

            // ── File replacements via Cloudinary (replaces GridFS) ──

            // Video principal
            if (request.VideoFile != null && request.VideoFile.Length > 0)
            {
                var newVideoUrl = await _cloudinary.UploadVideoAsync(request.VideoFile);
                if (newVideoUrl != null)
                {
                    // Clean up old GridFS files if they exist
                    foreach (var oldId in proyecto.EvidenciasVideoIds ?? new List<string>())
                        if (ObjectId.TryParse(oldId, out var o)) try { await _gridFS.DeleteAsync(o); } catch { }

                    updates.Add(Builders<Proyecto>.Update.Set(p => p.EvidenciasVideoIds, new List<string>()));
                    updates.Add(Builders<Proyecto>.Update.Set(p => p.VideoUrlOriginal, newVideoUrl));
                }
            }
            else if (!string.IsNullOrWhiteSpace(request.VideoUrl))
            {
                foreach (var oldId in proyecto.EvidenciasVideoIds ?? new List<string>())
                    if (ObjectId.TryParse(oldId, out var o)) try { await _gridFS.DeleteAsync(o); } catch { }

                updates.Add(Builders<Proyecto>.Update.Set(p => p.EvidenciasVideoIds, new List<string>()));
                updates.Add(Builders<Proyecto>.Update.Set(p => p.VideoUrlOriginal, request.VideoUrl.Trim()));
            }

            // Video preview
            if (request.VideoPreviewFile != null && request.VideoPreviewFile.Length > 0)
            {
                var newPreviewUrl = await _cloudinary.UploadVideoAsync(request.VideoPreviewFile, "codejury/previews");
                if (newPreviewUrl != null)
                {
                    foreach (var oldId in proyecto.EvidenciasVideoPreviewIds ?? new List<string>())
                        if (ObjectId.TryParse(oldId, out var o)) try { await _gridFS.DeleteAsync(o); } catch { }

                    updates.Add(Builders<Proyecto>.Update.Set(p => p.EvidenciasVideoPreviewIds, new List<string>()));
                    updates.Add(Builders<Proyecto>.Update.Set(p => p.VideoPreviewUrlOriginal, newPreviewUrl));
                }
            }
            else if (!string.IsNullOrWhiteSpace(request.VideoPreviewUrl))
            {
                foreach (var oldId in proyecto.EvidenciasVideoPreviewIds ?? new List<string>())
                    if (ObjectId.TryParse(oldId, out var o)) try { await _gridFS.DeleteAsync(o); } catch { }

                updates.Add(Builders<Proyecto>.Update.Set(p => p.EvidenciasVideoPreviewIds, new List<string>()));
                updates.Add(Builders<Proyecto>.Update.Set(p => p.VideoPreviewUrlOriginal, request.VideoPreviewUrl.Trim()));
            }

            // Informe
            if (request.InformeFile != null && request.InformeFile.Length > 0)
            {
                var newInformeUrl = await _cloudinary.UploadDocumentAsync(request.InformeFile);
                if (newInformeUrl != null)
                {
                    foreach (var oldId in proyecto.EvidenciasInformeIds ?? new List<string>())
                        if (ObjectId.TryParse(oldId, out var o)) try { await _gridFS.DeleteAsync(o); } catch { }

                    updates.Add(Builders<Proyecto>.Update.Set(p => p.EvidenciasInformeIds, new List<string>()));
                    updates.Add(Builders<Proyecto>.Update.Set(p => p.InformeUrlOriginal, newInformeUrl));
                }
            }

            // Logo
            if (request.LogoFile != null && request.LogoFile.Length > 0)
            {
                var newLogoUrl = await _cloudinary.UploadImageAsync(request.LogoFile, "codejury/logos");
                if (newLogoUrl != null)
                {
                    foreach (var oldId in proyecto.EvidenciasLogoIds ?? new List<string>())
                        if (ObjectId.TryParse(oldId, out var o)) try { await _gridFS.DeleteAsync(o); } catch { }

                    updates.Add(Builders<Proyecto>.Update.Set(p => p.EvidenciasLogoIds, new List<string>()));
                    updates.Add(Builders<Proyecto>.Update.Set(p => p.LogoUrlOriginal, newLogoUrl));
                }
            }

            // Reset to Pendiente so admin must re-approve the updated project
            updates.Add(Builders<Proyecto>.Update.Set(p => p.EstadoAprobacion, "Pendiente"));
            updates.Add(Builders<Proyecto>.Update.Set(p => p.MotivoRechazo, null));

            if (updates.Count == 0)
                return BadRequest("No se proporcionaron campos para actualizar.");

            var combined = Builders<Proyecto>.Update.Combine(updates);
            await _colProyectos.UpdateOneAsync(p => p.Id == id, combined);

            var updated = await _colProyectos.Find(p => p.Id == id).FirstOrDefaultAsync();
            return Ok(MapToResponse(updated!));
        }

        // --- APPROVAL ENDPOINTS ---


        [HttpPatch("{id}/aprobar")]
        public async Task<IActionResult> Aprobar(string id)
        {
            if (!ObjectId.TryParse(id, out _))
                return BadRequest("ID inválido.");

            var proyecto = await _colProyectos.Find(p => p.Id == id).FirstOrDefaultAsync();
            if (proyecto == null) return NotFound("Proyecto no encontrado.");

            var update = Builders<Proyecto>.Update
                .Set(p => p.EstadoAprobacion, "Activo")
                .Set(p => p.MotivoRechazo, null);

            await _colProyectos.UpdateOneAsync(p => p.Id == id, update);
            return Ok(new { message = "Proyecto aprobado exitosamente.", estadoAprobacion = "Activo" });
        }

        [HttpPatch("{id}/rechazar")]
        public async Task<IActionResult> Rechazar(string id, [FromBody] RechazarRequest request)
        {
            if (!ObjectId.TryParse(id, out _))
                return BadRequest("ID inválido.");

            var proyecto = await _colProyectos.Find(p => p.Id == id).FirstOrDefaultAsync();
            if (proyecto == null) return NotFound("Proyecto no encontrado.");

            var update = Builders<Proyecto>.Update
                .Set(p => p.EstadoAprobacion, "Rechazado")
                .Set(p => p.MotivoRechazo, request?.Motivo ?? "Sin motivo especificado");

            await _colProyectos.UpdateOneAsync(p => p.Id == id, update);
            return Ok(new { message = "Proyecto rechazado.", estadoAprobacion = "Rechazado" });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(string id)
        {
            if (!ObjectId.TryParse(id, out _))
                return BadRequest("ID inválido.");

            var proyecto = await _colProyectos.Find(p => p.Id == id).FirstOrDefaultAsync();
            if (proyecto == null) return NotFound("Proyecto no encontrado.");

            // Delete associated files from GridFS
            foreach (var videoId in proyecto.EvidenciasVideoIds ?? new List<string>())
            {
                if (ObjectId.TryParse(videoId, out var objId))
                {
                    try { await _gridFS.DeleteAsync(objId); } catch { /* File may not exist */ }
                }
            }
            foreach (var videoPreviewId in proyecto.EvidenciasVideoPreviewIds ?? new List<string>())
            {
                if (ObjectId.TryParse(videoPreviewId, out var objId))
                {
                    try { await _gridFS.DeleteAsync(objId); } catch { /* File may not exist */ }
                }
            }
            foreach (var docId in proyecto.EvidenciasInformeIds ?? new List<string>())
            {
                if (ObjectId.TryParse(docId, out var objId))
                {
                    try { await _gridFS.DeleteAsync(objId); } catch { /* File may not exist */ }
                }
            }
            foreach (var logoId in proyecto.EvidenciasLogoIds ?? new List<string>())
            {
                if (ObjectId.TryParse(logoId, out var objId))
                {
                    try { await _gridFS.DeleteAsync(objId); } catch { /* File may not exist */ }
                }
            }

            await _colProyectos.DeleteOneAsync(p => p.Id == id);
            return Ok(new { message = "Proyecto eliminado exitosamente." });
        }
        
        [HttpGet("download/{id}")]
        public async Task<IActionResult> DownloadFile(string id)
        {
            if (!ObjectId.TryParse(id, out var objectId))
            {
                return BadRequest("ID inválido.");
            }

            try
            {
                var stream = await _gridFS.OpenDownloadStreamAsync(objectId);
                if (stream == null) return NotFound("Archivo no encontrado.");

                var filename = stream.FileInfo.Filename;
                var ext = Path.GetExtension(filename).ToLowerInvariant();
                
                string contentType = "application/octet-stream";
                if (ext == ".pdf") contentType = "application/pdf";
                else if (ext == ".mp4") contentType = "video/mp4";
                else if (ext == ".webm") contentType = "video/webm";
                else if (ext == ".mov") contentType = "video/quicktime";
                else if (ext == ".doc") contentType = "application/msword";
                else if (ext == ".docx") contentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
                else if (ext == ".png") contentType = "image/png";
                else if (ext == ".jpg" || ext == ".jpeg") contentType = "image/jpeg";

                // Add Cache-Control header for better load times on frontend
                Response.Headers["Cache-Control"] = "public, max-age=604800"; // 7 days cache

                // DISK-CACHING OPTIMIZATION
                var tempPath = Path.Combine(Path.GetTempPath(), $"codejury_cache_{objectId}{ext}");
                
                // Si el archivo en caché no existe o está incompleto, lo descargamos (una sola vez)
                if (!System.IO.File.Exists(tempPath) || new FileInfo(tempPath).Length != stream.FileInfo.Length)
                {
                    using (var fileStream = new FileStream(tempPath, FileMode.Create, FileAccess.Write, FileShare.None))
                    {
                        await stream.CopyToAsync(fileStream);
                    }
                }
                
                // Return Physical File (Hyper-fast local streaming vs GridFS chunk fetching)
                Response.Headers["Content-Disposition"] = $"inline; filename=\"{filename}\"";
                return PhysicalFile(tempPath, contentType, enableRangeProcessing: true);
            }
            catch (GridFSFileNotFoundException)
            {
                return NotFound("Archivo no encontrado.");
            }
        }

        // Helper method inside Controller
        private ProyectoResponse MapToResponse(Proyecto proyecto)
        {
            var response = new ProyectoResponse
            {
                Id = proyecto.Id,
                Nombre = proyecto.Nombre,
                Descripcion = proyecto.Descripcion,
                Categoria = proyecto.Categoria,
                Equipo = proyecto.Equipo,
                Tecnologias = proyecto.Tecnologias ?? new List<string>(),
                AutorId = proyecto.AutorId,
                VersionActual = proyecto.VersionActual,
                Estado = proyecto.Estado,
                EstadoAprobacion = proyecto.EstadoAprobacion ?? "Activo",
                MotivoRechazo = proyecto.MotivoRechazo,
                EvidenciasVideoIds = proyecto.EvidenciasVideoIds ?? new List<string>(),
                EvidenciasInformeIds = proyecto.EvidenciasInformeIds ?? new List<string>(),
                RepositorioUrl = proyecto.RepositorioUrl,
                PromedioCalidadCodigo = proyecto.PromedioCalidadCodigo,
                PromedioFuncionalidad = proyecto.PromedioFuncionalidad,
                PromedioUxUi = proyecto.PromedioUxUi,
                TotalEvaluaciones = proyecto.TotalEvaluaciones,
                FechaCreacion = proyecto.FechaCreacion,
                // Cloudinary URLs take priority over everything
                VideoUrl = !string.IsNullOrEmpty(proyecto.VideoUrlOriginal) ? proyecto.VideoUrlOriginal : null,
                VideoPreviewUrl = !string.IsNullOrEmpty(proyecto.VideoPreviewUrlOriginal) ? proyecto.VideoPreviewUrlOriginal : null,
                InformeUrl = !string.IsNullOrEmpty(proyecto.InformeUrlOriginal) ? proyecto.InformeUrlOriginal : null,
                LogoUrl = !string.IsNullOrEmpty(proyecto.LogoUrlOriginal) ? proyecto.LogoUrlOriginal : null
            };

            // ── Fallback: old GridFS files (backward compatibility) ──
            // Only use GridFS URLs if no Cloudinary URL exists
            if (string.IsNullOrEmpty(response.VideoUrl) && proyecto.EvidenciasVideoIds != null && proyecto.EvidenciasVideoIds.Count > 0)
            {
                response.VideoUrl = $"{Request.Scheme}://{Request.Host}/api/Proyectos/download/{proyecto.EvidenciasVideoIds[0]}";
            }

            if (string.IsNullOrEmpty(response.VideoPreviewUrl) && proyecto.EvidenciasVideoPreviewIds != null && proyecto.EvidenciasVideoPreviewIds.Count > 0)
            {
                response.VideoPreviewUrl = $"{Request.Scheme}://{Request.Host}/api/Proyectos/download/{proyecto.EvidenciasVideoPreviewIds[0]}";
            }

            if (string.IsNullOrEmpty(response.InformeUrl) && proyecto.EvidenciasInformeIds != null && proyecto.EvidenciasInformeIds.Count > 0)
            {
                response.InformeUrl = $"{Request.Scheme}://{Request.Host}/api/Proyectos/download/{proyecto.EvidenciasInformeIds[0]}";
            }

            if (string.IsNullOrEmpty(response.LogoUrl) && proyecto.EvidenciasLogoIds != null && proyecto.EvidenciasLogoIds.Count > 0)
            {
                response.LogoUrl = $"{Request.Scheme}://{Request.Host}/api/Proyectos/download/{proyecto.EvidenciasLogoIds[0]}";
            }

            return response;
        }
    }

    public class RechazarRequest
    {
        public string? Motivo { get; set; }
    }
}

