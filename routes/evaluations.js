const express = require("express");
const Evaluation = require("../models/Evaluation");

const router = express.Router();

// Route de debug
router.get("/debug", async (req, res) => {
  try {
    console.log("🔍 Route debug appelée");
    const debugData = await Evaluation.debugDatabase();

    res.json({
      success: true,
      data: debugData,
      message: "Debug data récupérée",
    });
  } catch (error) {
    console.error("❌ Erreur route debug:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Statistiques générales
router.get("/statistiques", async (req, res) => {
  try {
    console.log("📊 Route /statistiques appelée");
    const statistiques = await Evaluation.getStatistiquesGenerales();
    
    res.json({
      success: true,
      data: statistiques,
      message: "Statistiques récupérées avec succès",
    });
  } catch (error) {
    console.error("❌ Erreur route /statistiques:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération des statistiques",
      details: error.message,
    });
  }
});

// Évaluations des apprentis
router.get("/apprentis", async (req, res) => {
  try {
    const { order = "desc" } = req.query;
    console.log("📋 Route /apprentis appelée avec order:", order);
    
    const evaluations = await Evaluation.getEvaluationsApprentis(order);
    
    res.json({
      success: true,
      data: evaluations,
      message: "Évaluations récupérées avec succès",
      count: evaluations.length,
    });
  } catch (error) {
    console.error("❌ Erreur route /apprentis:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération des évaluations",
      details: error.message,
    });
  }
});

// Statistiques par formation
router.get("/formation/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📊 Route /formation/:id appelée avec id:", id);
    
    const statistiques = await Evaluation.getStatistiquesParFormation(id);
    
    if (!statistiques) {
      return res.status(404).json({
        success: false,
        error: "Formation non trouvée",
      });
    }

    res.json({
      success: true,
      data: statistiques,
      message: "Statistiques de formation récupérées avec succès",
    });
  } catch (error) {
    console.error("❌ Erreur route /formation/:id:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération des statistiques de formation",
      details: error.message,
    });
  }
});

// Classement des apprentis
router.get("/classement", async (req, res) => {
  try {
    console.log("🏆 Route /classement appelée");
    const classement = await Evaluation.getClassementApprentis();
    
    res.json({
      success: true,
      data: classement,
      message: "Classement récupéré avec succès",
      count: classement.length,
    });
  } catch (error) {
    console.error("❌ Erreur route /classement:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération du classement",
      details: error.message,
    });
  }
});

// Statistiques par type de formation
router.get("/statistiques/type-formation", async (req, res) => {
  try {
    console.log("📊 Route /statistiques/type-formation appelée");
    
    const statistiques = await Evaluation.getStatistiquesParTypeFormation();
    
    res.json({
      success: true,
      data: statistiques,
      message: "Statistiques par type de formation récupérées avec succès",
      count: statistiques.length,
    });
  } catch (error) {
    console.error("❌ Erreur route /statistiques/type-formation:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération des statistiques par type de formation",
      details: error.message,
    });
  }
});

module.exports = router;