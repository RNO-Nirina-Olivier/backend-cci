const express = require("express");
const router = express.Router();
const Rapport = require("../models/Rapport");
const pool = require("../config/database");
const path = require("path");
const fs = require("fs");

// === MIDDLEWARE DE VALIDATION ===
const validateRapportParams = (req, res, next) => {
  const { id_apprenti, id_formation } = req.params;

  if (!id_apprenti || !id_formation) {
    return res.status(400).json({
      success: false,
      message: "Les paramètres id_apprenti et id_formation sont requis",
    });
  }

  next();
};

// === ROUTES ===

// 1. Télécharger le rapport PDF
router.get(
  "/telecharger/:id_apprenti/:id_formation",
  validateRapportParams,
  async (req, res) => {
    try {
      const { id_apprenti, id_formation } = req.params;

      console.log(
        `📥 Téléchargement PDF - Apprenti: ${id_apprenti}, Formation: ${id_formation}`
      );

      const { pdf, rapport } = await Rapport.telechargerRapportPDF(
        id_apprenti,
        id_formation
      );

      const nomFichier = `Rapport_${rapport.nom_apprenti}_${rapport.prenom_apprenti}.pdf`;

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${nomFichier}"`
      );
      res.setHeader("Content-Length", pdf.length);

      res.end(pdf);
    } catch (error) {
      console.error("❌ Erreur téléchargement PDF:", error);
      res.status(500).json({
        success: false,
        message: "Erreur génération PDF",
        error: error.message,
      });
    }
  }
);

// 2. Visualiser le rapport dans le navigateur
router.get(
  "/visualiser/:id_apprenti/:id_formation",
  validateRapportParams,
  async (req, res) => {
    try {
      const { id_apprenti, id_formation } = req.params;

      console.log(
        `👁️ Visualisation PDF - Apprenti: ${id_apprenti}, Formation: ${id_formation}`
      );

      const { pdf, rapport } = await Rapport.telechargerRapportPDF(
        id_apprenti,
        id_formation
      );

      const nomFichier = `Rapport_${rapport.nom_apprenti}_${rapport.prenom_apprenti}.pdf`;

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="${nomFichier}"`);

      res.send(pdf);
    } catch (error) {
      console.error("❌ Erreur visualisation PDF:", error);
      res.status(500).json({
        success: false,
        message: "Erreur visualisation PDF",
        error: error.message,
      });
    }
  }
);

// 3. Obtenir les données JSON du rapport
router.get(
  "/donnees/:id_apprenti/:id_formation",
  validateRapportParams,
  async (req, res) => {
    try {
      const { id_apprenti, id_formation } = req.params;

      console.log(
        `📊 Données JSON - Apprenti: ${id_apprenti}, Formation: ${id_formation}`
      );

      const rapport = await Rapport.genererRapportComplet(
        id_apprenti,
        id_formation
      );

      res.json({
        success: true,
        data: rapport,
      });
    } catch (error) {
      console.error("❌ Erreur données JSON:", error);
      res.status(500).json({
        success: false,
        message: "Erreur génération rapport",
        error: error.message,
      });
    }
  }
);

// 4. Générer et sauvegarder le rapport
router.post("/generer-sauvegarder", async (req, res) => {
  try {
    const { id_apprenti, id_formation } = req.body;

    if (!id_apprenti || !id_formation) {
      return res.status(400).json({
        success: false,
        message: "id_apprenti et id_formation requis",
      });
    }

    console.log(
      `💾 Génération+sauvegarde - Apprenti: ${id_apprenti}, Formation: ${id_formation}`
    );

    const result = await Rapport.genererEtSauvegarderRapport(
      id_apprenti,
      id_formation
    );

    res.json({
      success: true,
      message: "Rapport généré et sauvegardé",
      data: {
        rapport: result.rapport,
        fichier: result.fichier,
      },
    });
  } catch (error) {
    console.error("❌ Erreur génération+sauvegarde:", error);
    res.status(500).json({
      success: false,
      message: "Erreur génération rapport",
      error: error.message,
    });
  }
});

// 5. Obtenir tous les rapports d'un apprenti
router.get("/apprenti/:id_apprenti", async (req, res) => {
  try {
    const { id_apprenti } = req.params;

    if (!id_apprenti) {
      return res.status(400).json({
        success: false,
        message: "id_apprenti requis",
      });
    }

    console.log(`📋 Rapports apprenti: ${id_apprenti}`);

    const rapports = await Rapport.getRapportsByApprenti(id_apprenti);

    res.json({
      success: true,
      data: rapports,
    });
  } catch (error) {
    console.error("❌ Erreur rapports apprenti:", error);
    res.status(500).json({
      success: false,
      message: "Erreur récupération rapports",
      error: error.message,
    });
  }
});

// 6. Test de connexion
router.get(
  "/test/:id_apprenti/:id_formation",
  validateRapportParams,
  async (req, res) => {
    try {
      const { id_apprenti, id_formation } = req.params;

      console.log(
        `🧪 Test - Apprenti: ${id_apprenti}, Formation: ${id_formation}`
      );

      const rapport = await Rapport.genererRapportComplet(
        id_apprenti,
        id_formation
      );

      res.json({
        success: true,
        message: "Test réussi",
        data: {
          apprenti: `${rapport.nom_apprenti} ${rapport.prenom_apprenti}`,
          formation: rapport.metier_formation,
          numero_rapport: rapport.numero_rapport,
        },
      });
    } catch (error) {
      console.error("❌ Erreur test:", error);
      res.status(500).json({
        success: false,
        message: "Erreur test",
        error: error.message,
      });
    }
  }
);

// 7. Route pour fichiers PDF sauvegardés
router.get("/fichier/:nom_fichier", (req, res) => {
  try {
    const { nom_fichier } = req.params;
    const chemin = path.join(__dirname, "../public/rapports", nom_fichier);

    if (!fs.existsSync(chemin)) {
      return res.status(404).json({
        success: false,
        message: "Fichier non trouvé",
      });
    }

    res.sendFile(chemin);
  } catch (error) {
    console.error("❌ Erreur fichier:", error);
    res.status(500).json({
      success: false,
      message: "Erreur accès fichier",
      error: error.message,
    });
  }
});

// 8. Debug simple
router.get(
  "/debug/:id_apprenti/:id_formation",
  validateRapportParams,
  async (req, res) => {
    try {
      const { id_apprenti, id_formation } = req.params;

      console.log(
        `🐛 Debug - Apprenti: ${id_apprenti}, Formation: ${id_formation}`
      );

      const rapport = await Rapport.genererRapportComplet(
        id_apprenti,
        id_formation
      );

      const debugData = {
        identite: `${rapport.nom_apprenti} ${rapport.prenom_apprenti}`,
        formation: rapport.metier_formation,
        moyenne: rapport.moyenne_generale,
        mention: rapport.mention_generale,
        decision: rapport.decision_finale,
        presence: `${rapport.taux_presence}%`,
      };

      res.json({
        success: true,
        data: debugData,
      });
    } catch (error) {
      console.error("❌ Erreur debug:", error);
      res.status(500).json({
        success: false,
        message: "Erreur debug",
        error: error.message,
      });
    }
  }
);

// 9. Générer un rapport et le sauvegarder dans la table Rapports
router.post("/generer-db", async (req, res) => {
  try {
    const {
      id_apprenti,
      id_formation,
      type_rapport = "formation_complet",
      cree_par,
    } = req.body;

    if (!id_apprenti || !id_formation) {
      return res.status(400).json({
        success: false,
        message: "id_apprenti et id_formation sont requis",
      });
    }

    console.log(
      `💾 Génération rapport DB - Apprenti: ${id_apprenti}, Formation: ${id_formation}`
    );

    // 1. Générer le rapport complet
    const rapport = await Rapport.genererRapportComplet(
      id_apprenti,
      id_formation
    );

    // 2. Créer un numéro de rapport unique
    const numero_rapport =
      rapport.numero_rapport ||
      `RPT-${id_apprenti}-${id_formation}-${Date.now()}`;

    // 3. Générer le PDF
    const { pdf } = await Rapport.genererPDFRapport(id_apprenti, id_formation);

    // 4. Sauvegarder dans la table Rapports - CORRECTION ICI
    const id_rapport = `rapp_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;

    const query = `
      INSERT INTO Rapports (
        id_rapport, id_apprenti, id_formation, type_rapport, 
        numero_rapport, donnees_rapport, fichier_pdf, statut, cree_par
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    // CORRECTION: Convertir le Buffer en base64 CORRECTEMENT
    const pdfBase64 = pdf.toString("base64");

    const values = [
      id_rapport,
      id_apprenti,
      id_formation,
      type_rapport,
      numero_rapport,
      JSON.stringify(rapport),
      pdfBase64, // Maintenant c'est une vraie chaîne base64
      "generé",
      cree_par || null,
    ];

    const result = await pool.query(query, values);
    const rapportDB = result.rows[0];

    console.log(
      `✅ Rapport sauvegardé dans DB: ${rapportDB.id_rapport} (PDF: ${pdf.length} bytes)`
    );

    res.json({
      success: true,
      message: "Rapport généré et sauvegardé avec succès",
      rapport: rapportDB,
      numero_rapport: rapportDB.numero_rapport,
    });
  } catch (error) {
    console.error("❌ Erreur génération rapport DB:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la génération du rapport",
      error: error.message,
    });
  }
});

// 10. Obtenir tous les rapports d'un apprenti depuis la table Rapports
router.get("/apprenti/:id_apprenti/db", async (req, res) => {
  try {
    const { id_apprenti } = req.params;

    console.log(`📋 Rapports DB pour apprenti: ${id_apprenti}`);

    const query = `
      SELECT 
        r.*,
        a.nom as apprenti_nom,
        a.prenom as apprenti_prenom,
        f.metier as formation_metier,
        f.type_formation as formation_type,
        TO_CHAR(r.date_creation, 'DD/MM/YYYY HH24:MI') as date_creation_formatee
      FROM Rapports r
      LEFT JOIN Apprenti a ON r.id_apprenti = a.id_apprenti
      LEFT JOIN Formation f ON r.id_formation = f.id_formation
      WHERE r.id_apprenti = $1 AND r.statut != 'supprimé'
      ORDER BY r.date_creation DESC
    `;

    const result = await pool.query(query, [id_apprenti]);

    // Convertir les données JSONB
    const rapports = result.rows.map((row) => ({
      ...row,
      donnees_rapport:
        typeof row.donnees_rapport === "string"
          ? JSON.parse(row.donnees_rapport)
          : row.donnees_rapport,
    }));

    res.json(rapports);
  } catch (error) {
    console.error("❌ Erreur récupération rapports DB:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des rapports",
      error: error.message,
    });
  }
});

// 11. Obtenir tous les rapports
router.get("/db", async (req, res) => {
  try {
    const { page = 1, limit = 10, search = "" } = req.query;
    const offset = (page - 1) * limit;

    console.log(`📋 Tous les rapports DB - Page: ${page}, Limit: ${limit}`);

    let query = `
      SELECT 
        r.*,
        a.nom as apprenti_nom,
        a.prenom as apprenti_prenom,
        f.metier as formation_metier,
        f.type_formation as formation_type,
        TO_CHAR(r.date_creation, 'DD/MM/YYYY HH24:MI') as date_creation_formatee
      FROM Rapports r
      LEFT JOIN Apprenti a ON r.id_apprenti = a.id_apprenti
      LEFT JOIN Formation f ON r.id_formation = f.id_formation
      WHERE r.statut != 'supprimé'
    `;

    let countQuery = `
      SELECT COUNT(*) as total 
      FROM Rapports r
      WHERE r.statut != 'supprimé'
    `;

    const params = [];

    if (search) {
      query += `
        AND (
          a.nom ILIKE $${params.length + 1} OR 
          a.prenom ILIKE $${params.length + 1} OR 
          f.metier ILIKE $${params.length + 1} OR 
          r.numero_rapport ILIKE $${params.length + 1}
        )
      `;
      countQuery += `
        AND (
          EXISTS (
            SELECT 1 FROM Apprenti a 
            WHERE a.id_apprenti = r.id_apprenti 
            AND (a.nom ILIKE $1 OR a.prenom ILIKE $1)
          ) OR 
          EXISTS (
            SELECT 1 FROM Formation f 
            WHERE f.id_formation = r.id_formation 
            AND f.metier ILIKE $1
          ) OR 
          r.numero_rapport ILIKE $1
        )
      `;
      params.push(`%${search}%`);
    }

    query += ` ORDER BY r.date_creation DESC LIMIT $${
      params.length + 1
    } OFFSET $${params.length + 2}`;
    params.push(parseInt(limit), offset);

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, search ? [params[0]] : []),
    ]);

    const rapports = result.rows.map((row) => ({
      ...row,
      donnees_rapport:
        typeof row.donnees_rapport === "string"
          ? JSON.parse(row.donnees_rapport)
          : row.donnees_rapport,
    }));

    res.json({
      success: true,
      data: rapports,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(countResult.rows[0].total),
        totalPages: Math.ceil(countResult.rows[0].total / limit),
      },
    });
  } catch (error) {
    console.error("❌ Erreur récupération tous rapports:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des rapports",
      error: error.message,
    });
  }
});

// 12. Obtenir un rapport par ID
router.get("/db/:id_rapport", async (req, res) => {
  try {
    const { id_rapport } = req.params;

    console.log(`📋 Rapport DB ID: ${id_rapport}`);

    const query = `
      SELECT 
        r.*,
        a.nom as apprenti_nom,
        a.prenom as apprenti_prenom,
        f.metier as formation_metier,
        f.type_formation as formation_type,
        TO_CHAR(r.date_creation, 'DD/MM/YYYY HH24:MI') as date_creation_formatee
      FROM Rapports r
      LEFT JOIN Apprenti a ON r.id_apprenti = a.id_apprenti
      LEFT JOIN Formation f ON r.id_formation = f.id_formation
      WHERE r.id_rapport = $1 AND r.statut != 'supprimé'
    `;

    const result = await pool.query(query, [id_rapport]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Rapport non trouvé",
      });
    }

    const rapport = result.rows[0];
    rapport.donnees_rapport =
      typeof rapport.donnees_rapport === "string"
        ? JSON.parse(rapport.donnees_rapport)
        : rapport.donnees_rapport;

    res.json({
      success: true,
      data: rapport,
    });
  } catch (error) {
    console.error("❌ Erreur récupération rapport:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération du rapport",
      error: error.message,
    });
  }
});

// 13. Télécharger le PDF d'un rapport
router.get("/db/:id_rapport/pdf", async (req, res) => {
  try {
    const { id_rapport } = req.params;

    // 1. Récupérer les infos du rapport
    const query = `
      SELECT r.fichier_pdf, r.id_apprenti, r.id_formation, r.numero_rapport, 
             a.prenom, a.nom, f.metier
      FROM Rapports r
      LEFT JOIN Apprenti a ON r.id_apprenti = a.id_apprenti
      LEFT JOIN Formation f ON r.id_formation = f.id_formation
      WHERE r.id_rapport = $1 AND r.statut != 'supprimé'
    `;

    const result = await pool.query(query, [id_rapport]);
    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Rapport non trouvé" });
    }

    const rapport = result.rows[0];

    // 2. FONCTION DE VALIDATION PDF STRICTE
    const validateAndFixPDF = (pdfBase64) => {
      try {
        const pdfBuffer = Buffer.from(pdfBase64, "base64");

        // Vérifications multiples
        if (pdfBuffer.length < 1000) throw new Error("PDF trop petit");

        const header = pdfBuffer.slice(0, 8).toString();
        if (!header.startsWith("%PDF-"))
          throw new Error(`Mauvais header: ${header}`);

        // Vérifier la structure PDF basique (trailer)
        if (!pdfBuffer.includes("%%EOF"))
          throw new Error("Trailer PDF manquant");

        // Tester ouverture avec bibliothèque (optionnel mais recommandé)
        return { valid: true, buffer: pdfBuffer };
      } catch (error) {
        return { valid: false, error: error.message, base64: pdfBase64 };
      }
    };

    // 3. VALIDER LE PDF EN BD
    let pdfBuffer;
    if (rapport.fichier_pdf) {
      const validation = validateAndFixPDF(rapport.fichier_pdf);
      if (validation.valid) {
        pdfBuffer = validation.buffer;
        console.log(`✅ PDF BD valide: ${pdfBuffer.length} bytes`);
      } else {
        console.log(`⚠️ PDF BD corrompu, REGENERATION: ${validation.error}`);
      }
    }

    // 4. REGENERER SI NECESSAIRE (SOLUTION PRINCIPALE)
    if (!pdfBuffer) {
      console.log("🔄 Régénération PDF à la volée...");
      const { pdf: newPdf } = await Rapport.genererPDFRapport(
        rapport.id_apprenti,
        rapport.id_formation
      );

      if (!newPdf || newPdf.length === 0) {
        throw new Error("Génération PDF échouée");
      }

      // Double vérification
      const header = newPdf.slice(0, 8).toString();
      if (!header.startsWith("%PDF-")) {
        throw new Error(`PDF régénéré corrompu: ${header}`);
      }

      pdfBuffer = newPdf;

      // OPTION: Mettre à jour la BD en parallèle
      const pdfBase64 = pdfBuffer.toString("base64");
      await pool.query(
        "UPDATE Rapports SET fichier_pdf = $1 WHERE id_rapport = $2",
        [pdfBase64, id_rapport]
      );
      console.log("✅ BD mise à jour avec PDF régénéré");
    }

    // 5. ENVOI FINAL
    const nomFichier = `Rapport_${rapport.prenom || ""}_${rapport.nom || ""}_${
      rapport.numero_rapport || id_rapport
    }.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${nomFichier}"`
    );
    res.setHeader("Content-Length", pdfBuffer.length);

    console.log(`📥 Envoi PDF: ${pdfBuffer.length} bytes - ${nomFichier}`);
    res.end(pdfBuffer);
  } catch (error) {
    console.error("💥 Erreur PDF:", error);
    res.status(500).json({
      success: false,
      message: "PDF corrompu - régénération échouée",
      error: error.message,
    });
  }
});

// 14. Visualiser le PDF dans le navigateur
router.get("/db/:id_rapport/visualiser", async (req, res) => {
  try {
    const { id_rapport } = req.params;

    console.log(`👁️ Visualisation PDF rapport DB ID: ${id_rapport}`);

    // Récupérer le rapport
    const query = `
      SELECT r.fichier_pdf, r.numero_rapport
      FROM Rapports r
      WHERE r.id_rapport = $1 AND r.statut != 'supprimé'
    `;

    const result = await pool.query(query, [id_rapport]);

    if (result.rows.length === 0 || !result.rows[0].fichier_pdf) {
      return res.status(404).json({
        success: false,
        message: "PDF non disponible",
      });
    }

    // Convertir base64 en buffer
    const pdfBuffer = Buffer.from(result.rows[0].fichier_pdf, "base64");

    // Pour visualisation dans le navigateur
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="rapport_${result.rows[0].numero_rapport}.pdf"`
    );

    // Envoyer le PDF
    res.send(pdfBuffer);
  } catch (error) {
    console.error("❌ Erreur visualisation PDF:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la visualisation du PDF",
      error: error.message,
    });
  }
});

// 15. Supprimer un rapport (soft delete)
router.delete("/db/:id_rapport", async (req, res) => {
  try {
    const { id_rapport } = req.params;

    console.log(`🗑️ SUPPRESSION PHYSIQUE rapport DB ID: ${id_rapport}`);

    // 1. VÉRIFIER L'EXISTENCE AVANT SUPPRESSION
    const checkQuery = `
      SELECT id_rapport, numero_rapport, statut 
      FROM Rapports 
      WHERE id_rapport = $1
    `;

    const checkResult = await pool.query(checkQuery, [id_rapport]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Rapport non trouvé",
      });
    }

    const rapport = checkResult.rows[0];
    if (rapport.statut === "supprimé") {
      console.log(`⚠️ Rapport déjà supprimé: ${id_rapport}`);
    }

    // 2. SUPPRESSION PHYSIQUE DIRECTE (HARD DELETE)
    const deleteQuery = `
      DELETE FROM Rapports 
      WHERE id_rapport = $1
      RETURNING id_rapport, numero_rapport
    `;

    const result = await pool.query(deleteQuery, [id_rapport]);

    console.log(
      `✅ Rapport SUPPRIMÉ définitivement: ${result.rows[0].numero_rapport}`
    );

    res.json({
      success: true,
      message: "Rapport supprimé définitivement de la base de données",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("❌ Erreur suppression physique rapport:", error);

    res.status(500).json({
      success: false,
      message: "Erreur lors de la suppression définitive du rapport",
      error: error.message,
    });
  }
});

// 16. Statistiques des rapports
router.get("/stats", async (req, res) => {
  try {
    console.log("📊 Statistiques rapports");

    const queries = {
      total: `
        SELECT COUNT(*) as total_rapports
        FROM Rapports 
        WHERE statut != 'supprimé'
      `,
      par_type: `
        SELECT type_rapport, COUNT(*) as count
        FROM Rapports 
        WHERE statut != 'supprimé'
        GROUP BY type_rapport
        ORDER BY count DESC
      `,
      par_mois: `
        SELECT 
          TO_CHAR(date_creation, 'YYYY-MM') as mois,
          COUNT(*) as count
        FROM Rapports 
        WHERE statut != 'supprimé'
          AND date_creation >= CURRENT_DATE - INTERVAL '6 months'
        GROUP BY TO_CHAR(date_creation, 'YYYY-MM')
        ORDER BY mois DESC
      `,
      derniers: `
        SELECT 
          r.id_rapport, r.numero_rapport, r.date_creation,
          a.prenom, a.nom, f.metier
        FROM Rapports r
        LEFT JOIN Apprenti a ON r.id_apprenti = a.id_apprenti
        LEFT JOIN Formation f ON r.id_formation = f.id_formation
        WHERE r.statut != 'supprimé'
        ORDER BY r.date_creation DESC
        LIMIT 5
      `,
    };

    const [totalResult, typeResult, moisResult, derniersResult] =
      await Promise.all([
        pool.query(queries.total),
        pool.query(queries.par_type),
        pool.query(queries.par_mois),
        pool.query(queries.derniers),
      ]);

    const rapportsParType = {};
    typeResult.rows.forEach((row) => {
      rapportsParType[row.type_rapport] = parseInt(row.count);
    });

    res.json({
      success: true,
      data: {
        total_rapports: parseInt(totalResult.rows[0].total_rapports),
        rapports_par_type: rapportsParType,
        rapports_par_mois: moisResult.rows.map((row) => ({
          mois: row.mois,
          count: parseInt(row.count),
        })),
        derniers_rapports: derniersResult.rows,
      },
    });
  } catch (error) {
    console.error("❌ Erreur statistiques rapports:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des statistiques",
      error: error.message,
    });
  }
});

// 17. Générer un rapport complet (optimisé)
router.post("/generer-complet", async (req, res) => {
  try {
    const { id_apprenti, id_formation } = req.body;

    if (!id_apprenti || !id_formation) {
      return res.status(400).json({
        success: false,
        message: "id_apprenti et id_formation sont requis",
      });
    }

    console.log(
      `📊 Génération du rapport pour apprenti: ${id_apprenti}, formation: ${id_formation}`
    );

    // 1. Générer les données du rapport
    const rapport = await Rapport.genererRapportComplet(
      id_apprenti,
      id_formation
    );

    // 2. Générer le PDF
    const { pdf } = await Rapport.genererPDFRapport(id_apprenti, id_formation);

    // 3. Retourner les résultats
    res.json({
      success: true,
      message: "Rapport généré avec succès",
      numero_rapport: rapport.numero_rapport,
      apprenti: `${rapport.nom_apprenti} ${rapport.prenom_apprenti}`,
      formation: rapport.metier_formation,
      moyenne_generale: rapport.moyenne_generale,
      pdf_base64: pdf.toString("base64"), // Pour prévisualisation
      data: rapport, // Données complètes
    });
  } catch (error) {
    console.error("❌ Erreur génération rapport complet:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la génération du rapport",
      error: error.message,
    });
  }
});

// Ajouter cette route temporaire pour test
router.get("/test-pdf/:id_rapport", async (req, res) => {
  try {
    const { id_rapport } = req.params;

    const query = `
      SELECT fichier_pdf, numero_rapport 
      FROM Rapports 
      WHERE id_rapport = $1
    `;

    const result = await pool.query(query, [id_rapport]);

    if (result.rows.length === 0) {
      return res.status(404).send("Rapport non trouvé");
    }

    const rapport = result.rows[0];

    // Afficher les infos
    const info = `
      <h1>Test PDF: ${rapport.numero_rapport}</h1>
      <p>Type: ${typeof rapport.fichier_pdf}</p>
      <p>Longueur: ${rapport.fichier_pdf?.length || 0} caractères</p>
      <p>Premiers 200 caractères:<br>
      <textarea style="width:100%;height:100px">${
        typeof rapport.fichier_pdf === "string"
          ? rapport.fichier_pdf.substring(0, 200)
          : "Not a string"
      }</textarea></p>
      <p>
        <a href="/api/rapport/db/${id_rapport}/pdf">Télécharger PDF</a> | 
        <a href="/api/rapport/db/${id_rapport}/pdf?raw=1">Voir brut</a>
      </p>
    `;

    res.send(info);
  } catch (error) {
    res.status(500).send(`Erreur: ${error.message}`);
  }
});

// Route pour voir le contenu brut
router.get("/raw-pdf/:id_rapport", async (req, res) => {
  try {
    const { id_rapport } = req.params;

    const query = `
      SELECT fichier_pdf::text as pdf_text
      FROM Rapports 
      WHERE id_rapport = $1
    `;

    const result = await pool.query(query, [id_rapport]);

    if (result.rows.length === 0) {
      return res.status(404).send("Rapport non trouvé");
    }

    res.setHeader("Content-Type", "text/plain");
    res.send(result.rows[0].pdf_text);
  } catch (error) {
    res.status(500).send(`Erreur: ${error.message}`);
  }
});

// 18. Récupérer les formations d'un apprenti
router.get("/apprenti/:id_apprenti/formations", async (req, res) => {
  try {
    const { id_apprenti } = req.params;

    console.log(`📚 Formations pour apprenti: ${id_apprenti}`);

    // REQUÊTE QUI ACCEPTE TOUS LES STATUTS
    const query = `
      SELECT 
        f.id_formation,
        f.metier,
        f.type_formation,
        f.description,
        f.date_debut,
        f.date_fin,
        f.lieu_theorique,
        re.statut as statut_reinscription,
        re.date_reinscription,
        COALESCE((
          SELECT COUNT(*) 
          FROM Rapports r 
          WHERE r.id_formation = f.id_formation 
            AND r.id_apprenti = $1
        ), 0) as nombre_rapports,
        (
          SELECT MAX(date_creation)
          FROM Rapports r 
          WHERE r.id_formation = f.id_formation 
            AND r.id_apprenti = $1
        ) as dernier_rapport_date
      FROM Reinscription re
      JOIN Formation f ON re.id_formation = f.id_formation
      WHERE re.id_apprenti = $1
      ORDER BY 
        CASE re.statut 
          WHEN 'validee' THEN 1
          WHEN 'en_attente' THEN 2
          WHEN 'annulee' THEN 3
          ELSE 4
        END,
        re.date_reinscription DESC
    `;

    const result = await pool.query(query, [id_apprenti]);

    if (result.rows.length === 0) {
      // Si AUCUNE réinscription, montrer un message clair
      return res.json({
        success: true,
        data: [],
        count: 0,
        message: "Cet apprenti n'a aucune réinscription enregistrée",
      });
    }

    // Formater les résultats
    const formationsFormatees = result.rows.map((row) => {
      let duree = 0;
      if (row.date_debut && row.date_fin) {
        const dateDebut = new Date(row.date_debut);
        const dateFin = new Date(row.date_fin);
        const diffTime = Math.abs(dateFin - dateDebut);
        duree = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      }

      return {
        id_formation: row.id_formation,
        metier: row.metier,
        type_formation: row.type_formation,
        description: row.description || "",
        date_debut: row.date_debut,
        date_fin: row.date_fin,
        lieu_theorique: row.lieu_theorique || "",
        duree_jours: duree,
        nombre_rapports: row.nombre_rapports || 0,
        dernier_rapport_date: row.dernier_rapport_date,
        statut: row.statut_reinscription || "inconnu",
        source: "reinscription",
        statut_display: getStatutDisplay(row.statut_reinscription),
      };
    });

    res.json({
      success: true,
      data: formationsFormatees,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("❌ Erreur récupération formations:", error);
    res.status(500).json({
      success: false,
      message: "Erreur récupération formations",
      error: error.message,
    });
  }
});

// Helper pour afficher le statut en français
function getStatutDisplay(statut) {
  switch (statut) {
    case "validee":
      return "Validée";
    case "en_attente":
      return "En attente";
    case "annulee":
      return "Annulée";
    case "refusee":
      return "Refusée";
    default:
      return statut;
  }
}

// 19. Récupérer la formation actuelle d'un apprenti
router.get("/apprenti/:id_apprenti/formation-actuelle", async (req, res) => {
  try {
    const { id_apprenti } = req.params;

    console.log(`🎯 Formation actuelle pour apprenti: ${id_apprenti}`);

    const query = `
      SELECT 
        f.id_formation,
        f.metier,
        f.type_formation,
        f.description,
        f.date_debut,
        f.date_fin,
        f.lieu_theorique,
        f.duree,
        re.date_reinscription
      FROM Reinscription re
      JOIN Formation f ON re.id_formation = f.id_formation
      WHERE re.id_apprenti = $1 
        AND re.statut = 'validee'
        AND (f.date_fin IS NULL OR f.date_fin >= CURRENT_DATE)
      ORDER BY re.date_reinscription DESC
      LIMIT 1
    `;

    const result = await pool.query(query, [id_apprenti]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Aucune formation active trouvée",
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("❌ Erreur récupération formation actuelle:", error);
    res.status(500).json({
      success: false,
      message: "Erreur récupération formation actuelle",
      error: error.message,
    });
  }
});

// 20. Route simple pour récupérer la formation d'un apprenti
router.get("/apprenti-formation/:id_apprenti", async (req, res) => {
  try {
    const { id_apprenti } = req.params;

    console.log(`🔗 Apprenti -> Formation: ${id_apprenti}`);

    const query = `
      SELECT 
        f.id_formation,
        f.metier as formation
      FROM Reinscription re
      JOIN Formation f ON re.id_formation = f.id_formation
      WHERE re.id_apprenti = $1 AND re.statut = 'validee'
      ORDER BY re.date_reinscription DESC
      LIMIT 1
    `;

    const result = await pool.query(query, [id_apprenti]);

    if (result.rows.length === 0) {
      return res.json({
        success: false,
        message: "Aucune formation trouvée",
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("❌ Erreur apprenti-formation:", error);
    res.status(500).json({
      success: false,
      message: "Erreur récupération formation",
      error: error.message,
    });
  }
});
module.exports = router;
