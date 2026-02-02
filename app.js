const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

const routesConfig = [
  { path: "/api/utilisateurs", file: "./routes/utilisateurs" },
  { path: "/api/apprentis", file: "./routes/apprentis" },
  { path: "/api/formations", file: "./routes/formations" },
  { path: "/api/inscriptions", file: "./routes/inscriptions" },
  { path: "/api/matieres", file: "./routes/matieres" },
  { path: "/api/presences", file: "./routes/presences" },
  { path: "/api/notes", file: "./routes/notes" },
  { path: "/api/evaluations", file: "./routes/evaluations" },
  { path: "/api/suivi-pratiques", file: "./routes/suiviPratiques" },
  { path: "/api/certificats", file: "./routes/certificats" },
  { path: "/api/reinscriptions", file: "./routes/reinscriptions" },
  { path: "/api/rapport", file: "./routes/rapport" },
];
app.use(
  cors({
    origin: "*",
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Accept",
      "Cache-Control",
      "Pragma",
      "Expires",
      "X-Requested-With",
    ],
    exposedHeaders: ["Content-Disposition", "Content-Length"],
    preflightContinue: false,
    optionsSuccessStatus: 204,
  })
);

// 2. Middleware CORS spécifique pour les routes PDF (utilisant REGEX)
app.use(/^\/api\/rapport\/db\/.*\/pdf$/, (req, res, next) => {
  console.log(`📄 Middleware CORS pour PDF: ${req.method} ${req.path}`);

  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.header("Access-Control-Allow-Credentials", "true");
  res.header("Access-Control-Expose-Headers", "Content-Disposition");

  // Gestion des requêtes OPTIONS (preflight)
  if (req.method === "OPTIONS") {
    console.log("✅ Réponse OPTIONS pour PDF route");
    return res.status(204).end();
  }

  next();
});

// 3. Middleware CORS spécifique pour les routes visualiser (REGEX aussi)
app.use(/^\/api\/rapport\/db\/.*\/visualiser$/, (req, res, next) => {
  res.header("Access-Control-Allow-Origin", "http://localhost:4200");
  res.header("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.header("Access-Control-Allow-Credentials", "true");

  // Gestion des requêtes OPTIONS
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  next();
});

// 4. Middleware pour parser le JSON et URL-encoded
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// 5. Middleware de logging pour le débogage
app.use((req, res, next) => {
  next();
});

// ==================== CHARGEMENT DES ROUTES ====================

// Routes auth et dashboard (chargement conditionnel)
try {
  const authRouter = require("./routes/auth");
  app.use("/api/auth", authRouter);
} catch (error) {}

try {
  const dashboardRouter = require("./routes/dashboard");
  app.use("/api/dashboard", dashboardRouter);
} catch (error) {}

// Chargement sécurisé des routes principales
routesConfig.forEach((route) => {
  try {
    const router = require(route.file);

    if (router && typeof router === "function") {
      app.use(route.path, router);
    } else {
      // Route de secours
      app.use(route.path, (req, res) => {
        res.status(503).json({
          success: false,
          error: `Service ${route.path} temporairement indisponible`,
          message: "Le module n'a pas exporté un routeur valide",
        });
      });
    }
  } catch (error) {
    console.error(error.message);

    // Route de secours pour éviter le crash
    app.use(route.path, (req, res) => {
      res.status(503).json({
        success: false,
        error: `Service temporairement indisponible: ${route.path}`,
        message: "Le module est en cours de chargement",
        details:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    });
  }
});

// ==================== ROUTES DE TEST ET SANTÉ ====================

// ✅ Route de santé
app.get("/api/health", (req, res) => {
  const routesChargees = routesConfig
    .map((route) => route.path)
    .filter((path) => {
      try {
        require.resolve(routesConfig.find((r) => r.path === path).file);
        return true;
      } catch {
        return false;
      }
    });

  res.json({
    success: true,
    message: "✅ API Gestion Formation fonctionnelle",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
    port: process.env.PORT || 3000,
    cors_enabled: true,
    cors_origin: "http://localhost:4200",
    routes_chargees: routesChargees,
    total_routes: routesChargees.length,
    version: "1.0.0",
    status: "operational",
  });
});

// ✅ Route de test CORS spécifique
app.get("/api/test-cors-pdf", (req, res) => {
  // Headers CORS spécifiques pour test
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Credentials", "true");
  res.header("Access-Control-Expose-Headers", "Content-Disposition");

  res.json({
    success: true,
    message: "✅ Test CORS réussi pour PDF",
    timestamp: new Date().toISOString(),
    headers_received: req.headers,
    cors_configured: true,
    pdf_routes_supported: [
      "/api/rapport/db/:id/pdf",
      "/api/rapport/db/:id/visualiser",
    ],
  });
});

// ✅ Route de test pour reinscriptions
app.get("/api/test-reinscriptions", async (req, res) => {
  try {
    const pool = require("./config/database");
    const result = await pool.query(
      "SELECT COUNT(*) as count FROM reinscription"
    );

    res.json({
      success: true,
      message: "✅ Table reinscription accessible",
      count: parseInt(result.rows[0].count),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: "❌ Table reinscription inaccessible",
      details:
        process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

// ✅ Liste des routes disponibles
app.get("/api/routes", (req, res) => {
  const availableRoutes = routesConfig
    .filter((route) => {
      try {
        require.resolve(route.file);
        return true;
      } catch {
        return false;
      }
    })
    .map((route) => route.path);

  res.json({
    success: true,
    data: availableRoutes,
    total: availableRoutes.length,
    pdf_routes: [
      "GET /api/rapport/db/:id_rapport/pdf",
      "GET /api/rapport/db/:id_rapport/visualiser",
    ],
  });
});

// ==================== ROUTE RACINE ====================
app.get("/", (req, res) => {
  res.json({
    message: "🚀 Bienvenue sur l'API Gestion Formation",
    version: "1.0.0",
    documentation: {
      health_check: "/api/health",
      available_routes: "/api/routes",
      test_cors: "/api/test-cors-pdf",
      test_database: "/api/test-reinscriptions",
    },
    cors_configuration: {
      enabled: true,
      allowed_origin: "http://localhost:4200",
      pdf_support: "Actif (avec headers spécifiques)",
    },
    status: "running",
    timestamp: new Date().toISOString(),
  });
});

// ==================== GESTION DES ERREURS ====================

// ✅ Middleware de gestion des erreurs 404
app.use((req, res) => {
  console.warn(`❌ Route non trouvée: ${req.method} ${req.originalUrl}`);

  // Ajouter headers CORS même pour les 404
  res.header("Access-Control-Allow-Origin", "*");

  res.status(404).json({
    success: false,
    error: `Route non trouvée: ${req.method} ${req.originalUrl}`,
    available_endpoints: "/api/routes",
    suggestion: "Vérifiez l'URL ou consultez la liste des routes disponibles",
  });
});

// ✅ Middleware de gestion des erreurs globales
app.use((error, req, res, next) => {
  // Headers CORS même pour les erreurs
  res.header("Access-Control-Allow-Origin", "*");

  const errorResponse = {
    success: false,
    error: "Erreur interne du serveur",
    timestamp: new Date().toISOString(),
  };

  // Ajouter plus de détails en développement
  if (process.env.NODE_ENV === "development") {
    errorResponse.details = error.message;
    errorResponse.stack = error.stack;
  }

  res.status(500).json(errorResponse);
});

// ==================== GESTION DES SIGNALS ====================

// Gestion propre des arrêts
process.on("SIGINT", () => {
  console.log("🛑 Arrêt propre du serveur...");
  process.exit(0);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("💥 Rejection non gérée:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("💥 Exception non attrapée:", error);
  process.exit(1);
});

// ==================== DÉMARRAGE DU SERVEUR ====================

const PORT = process.env.PORT || 3000;

try {
  app.listen(PORT, () => {
    console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`);
  });
} catch (error) {
  console.error("💥 Impossible de démarrer le serveur:", error);
  process.exit(1);
}
