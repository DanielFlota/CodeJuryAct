using MongoDB.Driver;
using System.Security.Authentication;
using CodeJury;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Increase max request body size to 500MB for large video uploads via Cloudinary
builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 500 * 1024 * 1024; // 500 MB
});
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 500 * 1024 * 1024; // 500 MB
});

// MongoDB Configuration
// Retrieve connection string from configuration or use hardcoded (sensitive data should be in appsettings.json or environment variables in production)
string connectionString = "mongodb://batpache_db_user:Dg86FLimzhBbGDrm@ac-lhaafyh-shard-00-00.cymed2n.mongodb.net:27017,ac-lhaafyh-shard-00-01.cymed2n.mongodb.net:27017,ac-lhaafyh-shard-00-02.cymed2n.mongodb.net:27017/?ssl=true&authSource=admin&replicaSet=atlas-xvdb7n-shard-0&appName=CodeJury";

var settings = MongoClientSettings.FromConnectionString(connectionString);
settings.ServerApi = new ServerApi(ServerApiVersion.V1);
// Bypass SSL Certificate validation for local development/testing issues
settings.SslSettings = new SslSettings()
{
    ServerCertificateValidationCallback = (sender, certificate, chain, sslPolicyErrors) => true
};

var mongoClient = new MongoClient(settings);
var mongoDatabase = mongoClient.GetDatabase("CodeJuryDB");

// Register MongoDB services
builder.Services.AddSingleton<IMongoClient>(mongoClient);
builder.Services.AddSingleton(mongoDatabase);

// Register Cloudinary service
builder.Services.AddSingleton<CloudinaryService>();

// Enable CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll",
        builder =>
        {
            builder.AllowAnyOrigin()
                   .AllowAnyMethod()
                   .AllowAnyHeader();
        });
});

var app = builder.Build();

app.UseCors("AllowAll");

// Serve admin panel static files from wwwroot/
app.UseStaticFiles();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// app.UseHttpsRedirection();

app.UseAuthorization();

app.MapControllers();

app.Run();

