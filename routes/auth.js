const express = require("express");
const router = express.Router();
const pool = require("../config/database");

// Route basique de test
router.get("/test", (req, res) => {
  res.json({ message: "Auth route works!" });
});

// Route de connexion
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email et mot de passe requis",
      });
    }

    const userQuery = await pool.query(
      "SELECT id_user, username, email, mot_de_passe FROM utilisateur WHERE email = $1",
      [email.toLowerCase()]
    );

    if (userQuery.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Email ou mot de passe incorrect",
      });
    }

    const user = userQuery.rows[0];

    // Vérification basique du mot de passe (texte clair)
    if (password !== user.mot_de_passe) {
      return res.status(401).json({
        success: false,
        message: "Email ou mot de passe incorrect",
      });
    }

    const userResponse = {
      id: user.id_user,
      username: user.username,
      email: user.email,
    };

    res.json({
      success: true,
      message: "Connexion réussie",
      user: userResponse,
    });
  } catch (error) {
    console.error("Erreur connexion:", error);

    if (error.code === "42703") {
      // Erreur colonne inexistante
      console.error("❌ Colonne 'role' n'existe pas dans la table");
      return res.status(500).json({
        success: false,
        message: "Erreur de configuration de la base de données",
      });
    }

    res.status(500).json({
      success: false,
      message: "Erreur serveur",
    });
  }
});

router.get("/users", async (req, res) => {
  try {
    console.log("📋 Récupération des utilisateurs pour auth");
    const query = "SELECT id_user, username, email, telephone FROM utilisateur";
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error) {
    console.error("❌ Erreur récupération utilisateurs:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

module.exports = router;
