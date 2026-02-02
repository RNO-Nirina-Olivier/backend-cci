const express = require("express");
const router = express.Router();
const Dashboard = require("../models/Dashboard");

// GET - Toutes les données du dashboard
router.get("/", async (req, res) => {
  try {
    const dashboardData = await Dashboard.getFullDashboard();
    res.status(200).json({
      success: true,
      data: dashboardData,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Erreur dans getDashboardData:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur",
      error: error.message,
    });
  }
});

// GET - Statistiques seulement
router.get("/statistics", async (req, res) => {
  try {
    const statistics = await Dashboard.getStatistics();
    res.status(200).json({
      success: true,
      data: statistics,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des statistiques",
    });
  }
});

// GET - Évolution des inscriptions
router.get("/inscription-evolution", async (req, res) => {
  try {
    const { mois } = req.query;
    const data = await Dashboard.getInscriptionEvolution(mois || 6);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération de l'évolution",
    });
  }
});

// GET - Répartition des formations
router.get("/formation-repartition", async (req, res) => {
  try {
    const data = await Dashboard.getFormationRepartition();
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération de la répartition",
    });
  }
});

// GET - Formations à venir
router.get("/upcoming-formations", async (req, res) => {
  try {
    const { limit } = req.query;
    const data = await Dashboard.getUpcomingFormations(limit || 5);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des formations",
    });
  }
});

// GET - Dernières inscriptions
router.get("/recent-inscriptions", async (req, res) => {
  try {
    const { limit } = req.query;
    const data = await Dashboard.getRecentInscriptions(limit || 10);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des inscriptions",
    });
  }
});

// GET - Notes moyennes
router.get("/average-scores", async (req, res) => {
  try {
    const data = await Dashboard.getAverageScores();
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des notes",
    });
  }
});

// GET - Taux de présence
router.get("/attendance-rate", async (req, res) => {
  try {
    const data = await Dashboard.getAttendanceRate();
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des taux de présence",
    });
  }
});

// GET - Alertes
router.get("/alerts", async (req, res) => {
  try {
    const data = await Dashboard.getAlerts();
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des alertes",
    });
  }
});

router.get("/attendance-weekly", async (req, res) => {
  try {
    const { weeks } = req.query;
    const data = await Dashboard.getAttendanceRateByWeek(weeks || 8);
    res.status(200).json({ success: true, data });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Erreur taux présence hebdo" });
  }
});

module.exports = router;
