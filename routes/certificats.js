const express = require("express");
const router = express.Router();
const Certificat = require("../models/Certificat");
const pool = require("../config/database");

// Middleware CORS
router.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "http://localhost:4200");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Accept, Cache-Control"
  );

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  next();
});

// === ROUTES CRUD ===

// GET tous les certificats
router.get("/", async (req, res) => {
  try {
    console.log("📥 GET /api/certificats appelé");
    const certificats = await Certificat.findAll();
    res.json(certificats);
  } catch (error) {
    console.error("❌ Erreur GET /certificats:", error);
    res.status(500).json({
      error: "Erreur lors de la récupération des certificats",
      details: error.message,
    });
  }
});

// GET certificat par ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const certificat = await Certificat.findById(id);

    if (!certificat) {
      return res.status(404).json({
        error: "Certificat non trouvé",
        id: id,
      });
    }

    res.json(certificat);
  } catch (error) {
    console.error(`❌ Erreur GET /certificats/${req.params.id}:`, error);
    res.status(500).json({
      error: "Erreur lors de la récupération du certificat",
      details: error.message,
    });
  }
});

// POST nouveau certificat
router.post("/", async (req, res) => {
  try {
    const {
      id_apprenti,
      id_formation,
      date_delivrance,
      numero_certificat,
      fichier_pdf,
    } = req.body;

    console.log("📥 POST /certificats - Données reçues:", req.body);

    // Validation des données requises
    if (
      !id_apprenti ||
      !id_formation ||
      !date_delivrance ||
      !numero_certificat
    ) {
      return res.status(400).json({
        error: "Champs obligatoires manquants",
        required: [
          "id_apprenti",
          "id_formation",
          "date_delivrance",
          "numero_certificat",
        ],
        received: req.body,
      });
    }

    // Vérifier si l'apprenti et la formation existent
    const relations = await Certificat.verifierRelations(
      id_apprenti,
      id_formation
    );
    if (!relations.apprentiExists) {
      return res.status(400).json({
        error: "L'apprenti spécifié n'existe pas",
        id_apprenti: id_apprenti,
      });
    }
    if (!relations.formationExists) {
      return res.status(400).json({
        error: "La formation spécifiée n'existe pas",
        id_formation: id_formation,
      });
    }

    // Vérifier si le numéro de certificat existe déjà
    const numeroExists = await Certificat.numeroExists(numero_certificat);
    if (numeroExists) {
      return res.status(400).json({
        error: "Ce numéro de certificat existe déjà",
        numero_certificat: numero_certificat,
      });
    }

    // Créer le certificat avec recherche automatique des notes
    const nouveauCertificat = await Certificat.createAvecNotes({
      id_apprenti,
      id_formation,
      date_delivrance,
      numero_certificat,
      fichier_pdf: fichier_pdf || `certificat-${numero_certificat}.pdf`,
    });

    res.status(201).json(nouveauCertificat);
  } catch (error) {
    console.error("❌ Erreur POST /certificats:", error);
    res.status(500).json({
      error: "Erreur lors de la création du certificat",
      details: error.message,
    });
  }
});

// PUT modifier certificat
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      id_apprenti,
      id_formation,
      date_delivrance,
      numero_certificat,
      fichier_pdf,
    } = req.body;

    // Validation des données requises
    if (
      !id_apprenti ||
      !id_formation ||
      !date_delivrance ||
      !numero_certificat
    ) {
      return res.status(400).json({
        error: "Champs obligatoires manquants",
        required: [
          "id_apprenti",
          "id_formation",
          "date_delivrance",
          "numero_certificat",
        ],
        received: req.body,
      });
    }

    // Vérifier si le certificat existe
    const certificatExistant = await Certificat.findById(id);
    if (!certificatExistant) {
      return res.status(404).json({
        error: "Certificat non trouvé",
        id: id,
      });
    }

    // Vérifier si le numéro de certificat existe déjà (pour un autre certificat)
    if (numero_certificat !== certificatExistant.numero_certificat) {
      const numeroExists = await Certificat.numeroExists(numero_certificat, id);
      if (numeroExists) {
        return res.status(400).json({
          error: "Ce numéro de certificat existe déjà",
          numero_certificat: numero_certificat,
        });
      }
    }

    const certificatModifie = await Certificat.update(id, {
      id_apprenti,
      id_formation,
      date_delivrance,
      numero_certificat,
      fichier_pdf: fichier_pdf || certificatExistant.fichier_pdf,
    });

    res.json(certificatModifie);
  } catch (error) {
    console.error(`❌ Erreur PUT /certificats/${req.params.id}:`, error);
    res.status(500).json({
      error: "Erreur lors de la modification du certificat",
      details: error.message,
    });
  }
});

// DELETE certificat
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const certificatExistant = await Certificat.findById(id);

    if (!certificatExistant) {
      return res.status(404).json({
        error: "Certificat non trouvé",
        id: id,
      });
    }

    await Certificat.delete(id);
    res.status(204).send();
  } catch (error) {
    console.error(`❌ Erreur DELETE /certificats/${req.params.id}:`, error);
    res.status(500).json({
      error: "Erreur lors de la suppression du certificat",
      details: error.message,
    });
  }
});

// === ROUTES SPÉCIFIQUES ===

// RECHERCHE DE CERTIFICATS
router.get("/search", async (req, res) => {
  try {
    const { q } = req.query;

    if (!q || q.trim() === "") {
      return res.status(400).json({
        error: "Le terme de recherche est requis",
        example: "/api/certificats/search?q=Jean",
      });
    }

    const searchTerm = q.trim();
    const resultats = await Certificat.search(searchTerm);

    if (resultats.length === 0) {
      return res.status(404).json({
        error: "Aucun certificat trouvé",
        searchTerm: searchTerm,
        suggestion: "Essayez avec un autre terme de recherche",
      });
    }

    res.json(resultats);
  } catch (error) {
    console.error("❌ Erreur GET /certificats/search:", error);
    res.status(500).json({
      error: "Erreur lors de la recherche",
      details: error.message,
    });
  }
});

// GET certificats par apprenti
router.get("/apprenti/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const certificats = await Certificat.findByApprenti(id);
    res.json(certificats);
  } catch (error) {
    console.error(
      `❌ Erreur GET /certificats/apprenti/${req.params.id}:`,
      error
    );
    res.status(500).json({
      error: "Erreur lors de la récupération des certificats",
      details: error.message,
    });
  }
});

// GET certificats par formation
router.get("/formation/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const certificats = await Certificat.findByFormation(id);
    res.json(certificats);
  } catch (error) {
    console.error(
      `❌ Erreur GET /certificats/formation/${req.params.id}:`,
      error
    );
    res.status(500).json({
      error: "Erreur lors de la récupération des certificats",
      details: error.message,
    });
  }
});

// GET certificats par date
router.get("/date/:date", async (req, res) => {
  try {
    const { date } = req.params;
    const certificats = await Certificat.findByDate(date);
    res.json(certificats);
  } catch (error) {
    console.error(`❌ Erreur GET /certificats/date/${req.params.date}:`, error);
    res.status(500).json({
      error: "Erreur lors de la récupération des certificats",
      details: error.message,
    });
  }
});

// === GÉNÉRATION PDF ===
// router.get("/:id/pdf", async (req, res) => {
//   const certificatId = req.params.id;
//   console.log("🟡 Début génération PDF pour:", certificatId);

//   try {
//     const certificat = await Certificat.findById(certificatId);
//     if (!certificat) {
//       return res.status(404).json({
//         error: "Certificat non trouvé",
//         id: certificatId,
//       });
//     }

//     // Validation des données requises pour le PDF
//     if (!certificat.apprenti_nom || !certificat.formation_metier) {
//       return res.status(400).json({
//         error: "Données incomplètes pour générer le PDF",
//         missing: {
//           nom: !certificat.apprenti_nom,
//           metier: !certificat.formation_metier,
//         },
//         certificat_id: certificatId,
//       });
//     }

//     // ✅ Headers PDF avec CORS explicite
//     const filename = `certificat-${certificat.numero_certificat}.pdf`;

//     res.setHeader("Content-Type", "application/pdf");
//     res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
//     res.setHeader("Access-Control-Allow-Origin", "http://localhost:4200");
//     res.setHeader("Access-Control-Expose-Headers", "Content-Disposition");

//     console.log("🟢 Génération du PDF...");

//     // ✅ Utiliser la version debug d'abord pour tester
//     const pdfBuffer = await Certificat.genererPDFCertificatDebug(certificatId);
//     console.log("✅ PDF généré, taille:", pdfBuffer.length, "bytes");

//     res.send(pdfBuffer);
//   } catch (error) {
//     console.error("❌ Erreur génération PDF:", error);
//     if (!res.headersSent) {
//       res.status(500).json({
//         error: "Erreur lors de la génération du PDF",
//         details: error.message,
//       });
//     }
//   }
// });

// === ROUTES UTILITAIRES ===

// Vérifier si un numéro de certificat existe
router.get("/check-numero", async (req, res) => {
  try {
    const { numero, excludeId } = req.query;

    if (!numero) {
      return res.status(400).json({
        error: "Le numéro de certificat est requis",
      });
    }

    const exists = await Certificat.numeroExists(numero, excludeId || null);
    res.json({ exists });
  } catch (error) {
    console.error("❌ Erreur vérification numéro:", error);
    res.status(500).json({
      error: "Erreur lors de la vérification du numéro",
      details: error.message,
    });
  }
});

// Obtenir le prochain numéro de certificat
router.get("/next-number", async (req, res) => {
  try {
    const nextNumber = await Certificat.getProchainNumero();
    res.json({ nextNumber });
  } catch (error) {
    console.error("❌ Erreur next-number:", error);
    res.status(500).json({ error: error.message });
  }
});

// Statistiques des certificats
router.get("/stats/overview", async (req, res) => {
  try {
    const stats = await Certificat.getStats();
    res.json(stats);
  } catch (error) {
    console.error("❌ Erreur récupération stats:", error);
    res.status(500).json({ error: error.message });
  }
});

// Route de santé du serveur
router.get("/health", (req, res) => {
  res.json({
    status: "OK",
    timestamp: new Date().toISOString(),
    memory: process.memoryUsage(),
    uptime: process.uptime(),
  });
});

// Route test
router.get("/test", (req, res) => {
  res.json({
    message: "Route certificats fonctionnelle!",
    endpoints: {
      "GET /": "Liste tous les certificats",
      "GET /:id": "Récupère un certificat par ID",
      "POST /": "Crée un nouveau certificat",
      "PUT /:id": "Modifie un certificat",
      "DELETE /:id": "Supprime un certificat",
      "GET /search?q=term": "Recherche des certificats",
      "GET /apprenti/:id": "Certificats par apprenti",
      "GET /formation/:id": "Certificats par formation",
      "GET /date/:date": "Certificats par date",
      "GET /:id/pdf": "Génère le PDF du certificat",
      "GET /check-numero": "Vérifie si un numéro existe",
      "GET /next-number": "Prochain numéro disponible",
      "GET /stats/overview": "Statistiques des certificats",
      "GET /health": "Santé du serveur",
    },
  });
});

// CORRECTION : Route de diagnostic déplacée ici
router.get("/diagnostic/note-structure", async (req, res) => {
  try {
    // Vérifier si la méthode existe dans le modèle
    if (typeof Certificat.diagnostiquerTableNote === "function") {
      const structure = await Certificat.diagnostiquerTableNote();
      res.json(structure);
    } else {
      res.status(501).json({
        error: "Méthode diagnostiquerTableNote non disponible",
        suggestion: "Vérifiez le modèle Certificat",
      });
    }
  } catch (error) {
    console.error("❌ Erreur diagnostic note structure:", error);
    res.status(500).json({
      error: "Erreur lors du diagnostic",
      details: error.message,
    });
  }
});

// CORRECTION : Route de test simple
router.get("/debug/test-simple", async (req, res) => {
  try {
    console.log("🧪 Route de test /debug/test-simple appelée");

    // Test simple de la base de données
    const testQuery = await require("../config/database").query(
      "SELECT COUNT(*) as count FROM certificat"
    );
    const count = testQuery.rows[0].count;

    res.json({
      success: true,
      message: "Route de test fonctionnelle",
      certificats_count: parseInt(count),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("❌ Erreur route test:", error);
    res.status(500).json({
      success: false,
      error: "Erreur route test",
      message: error.message,
    });
  }
});
// Dans routes/certificats.js - MODIFIEZ TEMPORAIREMENT
router.get("/:id/pdf", async (req, res) => {
  const certificatId = req.params.id;
  console.log("🟡 Début génération PDF pour:", certificatId);

  try {
    const certificat = await Certificat.findById(certificatId);
    if (!certificat) {
      return res.status(404).json({
        error: "Certificat non trouvé",
        id: certificatId,
      });
    }

    // Validation des données requises pour le PDF
    if (!certificat.apprenti_nom || !certificat.formation_metier) {
      return res.status(400).json({
        error: "Données incomplètes pour générer le PDF",
        missing: {
          nom: !certificat.apprenti_nom,
          metier: !certificat.formation_metier,
        },
        certificat_id: certificatId,
      });
    }

    // Headers PDF
    const filename = `certificat-${certificat.numero_certificat}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    console.log("🟢 Génération du PDF...");

    // ✅ UTILISEZ LA MÉTHODE PRINCIPALE AU LIEU DE LA DEBUG
    const pdfBuffer = await Certificat.genererPDFCertificat(certificatId);
    console.log("✅ PDF généré, taille:", pdfBuffer.length, "bytes");

    res.send(pdfBuffer);
  } catch (error) {
    console.error("❌ Erreur génération PDF:", error);
    if (!res.headersSent) {
      res.status(500).json({
        error: "Erreur lors de la génération du PDF",
        details: error.message,
      });
    }
  }
});
// Vérifier si un numéro de certificat existe
router.get("/check-numero", async (req, res) => {
  try {
    const { numero, excludeId } = req.query;
    console.log("🔍 Vérification numéro:", { numero, excludeId });

    if (!numero) {
      return res.status(400).json({
        error: "Le numéro de certificat est requis",
      });
    }

    const exists = await Certificat.numeroExists(numero, excludeId || null);
    res.json({ exists });
  } catch (error) {
    console.error("❌ Erreur vérification numéro:", error);
    res.status(500).json({
      error: "Erreur lors de la vérification du numéro",
      details: error.message,
    });
  }
});

// Obtenir le prochain numéro de certificat
router.get("/next-number", async (req, res) => {
  try {
    const nextNumber = await Certificat.getProchainNumero();
    console.log("🔢 Prochain numéro généré:", nextNumber);
    res.json({ nextNumber });
  } catch (error) {
    console.error("❌ Erreur next-number:", error);
    res.status(500).json({
      error: "Erreur lors de la génération du numéro",
      details: error.message,
    });
  }
});

// === ROUTE POUR LE CALCUL DÉTAILLÉ DES MOYENNES ===
router.get("/formation/:id_formation/calcul-moyennes", async (req, res) => {
  try {
    const { id_formation } = req.params;

    // Récupérer les informations de la formation
    const formationResult = await pool.query(
      "SELECT id_formation, metier, type_formation FROM formation WHERE id_formation = $1",
      [id_formation]
    );

    if (formationResult.rows.length === 0) {
      return res.status(404).json({
        error: "Formation non trouvée",
        id_formation: id_formation,
      });
    }

    const formation = formationResult.rows[0];

    // Définir les types de formations duales
    const typesFormationsDuales = [
      "Formation duale",
      "duale",
      "DUALE",
      "Duale",
      "formation dual",
      "dual",
      "professionnel_dual",
      "PROFESSIONNEL_DUAL",
      "Professionnel Dual",
      "professionnel dual",
    ];

    const isFormationDuale = typesFormationsDuales.includes(
      formation.type_formation
    );

    console.log(
      `🔍 Calcul moyennes - Formation: ${formation.metier}, Type: ${formation.type_formation}, Duale: ${isFormationDuale}`
    );

    // Requête pour récupérer tous les apprentis avec leurs notes détaillées
    const query = `
      SELECT 
        a.id_apprenti,
        a.nom,
        a.prenom,
        a.email,
        a.telephone,
        a.date_naissance,
        
        -- Moyenne théorique (calculée correctement)
        COALESCE((
          SELECT AVG(n.note_theorique)
          FROM note n
          WHERE n.id_apprenti = a.id_apprenti
          AND n.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = $1)
          AND n.note_theorique IS NOT NULL
        ), 0) as moyenne_theorique,
        
        -- Nombre de matières avec notes
        COALESCE((
          SELECT COUNT(DISTINCT n.id_matiere)
          FROM note n
          WHERE n.id_apprenti = a.id_apprenti
          AND n.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = $1)
          AND n.note_theorique IS NOT NULL
        ), 0) as nombre_matieres,
        
        -- Note pratique
        COALESCE((
          SELECT np.note_pratique
          FROM notepratique np
          WHERE np.id_apprenti = a.id_apprenti
          AND np.id_formation = $1
          LIMIT 1
        ), 0) as note_pratique,
        
        -- Liste des notes théoriques pour debug
        (
          SELECT JSON_AGG(n2.note_theorique)
          FROM note n2
          WHERE n2.id_apprenti = a.id_apprenti
          AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = $1)
          AND n2.note_theorique IS NOT NULL
        ) as notes_theoriques_list
        
      FROM apprenti a
      WHERE EXISTS (
        SELECT 1 FROM note n 
        WHERE n.id_apprenti = a.id_apprenti 
        AND n.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = $1)
        AND n.note_theorique IS NOT NULL
      )
      ORDER BY a.nom, a.prenom
    `;

    const result = await pool.query(query, [id_formation]);

    // Fonction de calcul unifiée
    const calculerMoyenneGenerale = (
      moyenneTheorique,
      notePratique,
      typeFormation
    ) => {
      const typesFormationsDuales = [
        "Formation duale",
        "duale",
        "DUALE",
        "Duale",
        "formation dual",
        "dual",
        "professionnel_dual",
        "PROFESSIONNEL_DUAL",
        "Professionnel Dual",
        "professionnel dual",
      ];

      const isFormationDuale = typesFormationsDuales.includes(typeFormation);

      console.log(
        `🔍 Calcul moyenne - Type: "${typeFormation}", Duale: ${isFormationDuale}`
      );
      console.log(
        `📊 Données - Théorique: ${moyenneTheorique}, Pratique: ${notePratique}`
      );

      if (isFormationDuale && notePratique > 0) {
        // Formation duale: (moyenne théorique + note pratique) / 2
        const moyenne = (moyenneTheorique + notePratique) / 2;
        console.log(
          `✅ Formation duale: (${moyenneTheorique} + ${notePratique}) / 2 = ${moyenne}`
        );
        return moyenne;
      } else {
        // Autres formations: moyenne théorique seulement
        console.log(`✅ ${typeFormation}: Théorique = ${moyenneTheorique}`);
        return moyenneTheorique;
      }
    };

    const toNumber = (value) => {
      if (value === null || value === undefined) return 0;
      const num = parseFloat(value);
      return isNaN(num) ? 0 : num;
    };

    const apprentisAvecCalculs = result.rows.map((apprenti) => {
      const moyenneTheorique = toNumber(apprenti.moyenne_theorique);
      const notePratique = toNumber(apprenti.note_pratique);
      const nombreMatieres = parseInt(apprenti.nombre_matieres) || 0;

      // Calcul de la moyenne générale selon le type de formation
      const moyenneGenerale = calculerMoyenneGenerale(
        moyenneTheorique,
        notePratique,
        formation.type_formation
      );

      // Déterminer les statuts
      const statutAdmission = moyenneGenerale >= 10 ? "Admis" : "Non admis";
      const eligibleCertificat =
        moyenneGenerale >= 12 ? "Éligible" : "Non éligible";

      // Détails du calcul pour l'affichage
      let detailsCalcul = "";
      let formuleUtilisee = "";

      if (isFormationDuale && notePratique > 0) {
        detailsCalcul = `Formation duale: (${moyenneTheorique.toFixed(
          2
        )} + ${notePratique.toFixed(2)}) / 2 = ${moyenneGenerale.toFixed(2)}`;
        formuleUtilisee = "dual";
      } else {
        detailsCalcul = `${
          formation.type_formation
        }: Moyenne théorique = ${moyenneGenerale.toFixed(2)}`;
        formuleUtilisee = "standard";
      }

      return {
        id_apprenti: apprenti.id_apprenti,
        nom: apprenti.nom,
        prenom: apprenti.prenom,
        email: apprenti.email,
        telephone: apprenti.telephone,
        date_naissance: apprenti.date_naissance,
        type_formation: formation.type_formation,
        metier: formation.metier,
        moyenne_theorique: parseFloat(moyenneTheorique.toFixed(2)),
        note_pratique: parseFloat(notePratique.toFixed(2)),
        nombre_matieres: nombreMatieres,
        moyenne_generale: parseFloat(moyenneGenerale.toFixed(2)),
        statut_admission: statutAdmission,
        eligible_certificat: eligibleCertificat,
        details_calcul: detailsCalcul,
        formule_utilisee: formuleUtilisee,
        is_formation_duale: isFormationDuale,
        notes_theoriques_list: apprenti.notes_theoriques_list || [],
      };
    });

    // Calcul des statistiques globales
    const totalApprentis = apprentisAvecCalculs.length;
    const admis = apprentisAvecCalculs.filter(
      (a) => a.statut_admission === "Admis"
    ).length;
    const eligibles = apprentisAvecCalculs.filter(
      (a) => a.eligible_certificat === "Éligible"
    ).length;
    const moyenneGeneraleFormation =
      totalApprentis > 0
        ? parseFloat(
            (
              apprentisAvecCalculs.reduce(
                (sum, a) => sum + a.moyenne_generale,
                0
              ) / totalApprentis
            ).toFixed(2)
          )
        : 0;

    console.log(
      `✅ Calcul terminé pour "${formation.metier}" (${formation.type_formation})`
    );
    console.log(
      `📊 ${totalApprentis} apprentis, ${admis} admis, ${eligibles} éligibles, Moyenne: ${moyenneGeneraleFormation}`
    );

    res.json({
      formation: formation,
      statistiques: {
        total_apprentis: totalApprentis,
        admis: admis,
        eligibles_certificat: eligibles,
        moyenne_generale_formation: moyenneGeneraleFormation,
        taux_reussite:
          totalApprentis > 0
            ? parseFloat(((admis / totalApprentis) * 100).toFixed(2))
            : 0,
      },
      apprentis: apprentisAvecCalculs,
    });
  } catch (error) {
    console.error("❌ Erreur calcul détaillé des moyennes:", error);
    res.status(500).json({
      error: "Erreur lors du calcul des moyennes",
      details: error.message,
    });
  }
});

// CORRIGEZ la partie calcul des moyennes
router.get("/formation/:id_formation/apprentis", async (req, res) => {
  try {
    const { id_formation } = req.params;

    const formationCheck = await pool.query(
      "SELECT id_formation, metier, type_formation FROM formation WHERE id_formation = $1",
      [id_formation]
    );

    if (formationCheck.rows.length === 0) {
      return res.status(404).json({
        error: "Formation non trouvée",
        id_formation: id_formation,
      });
    }

    const formation = formationCheck.rows[0];

    // ✅ CORRECTION : Définir clairement quels types sont duales
    const typesFormationsDuales = [
      "Formation duale",
      "duale",
      "DUALE",
      "Duale",
    ];
    const isFormationDuale = typesFormationsDuales.includes(
      formation.type_formation
    );

    console.log(
      `🔍 Type formation: "${formation.type_formation}", Est duale: ${isFormationDuale}`
    );

    const query = `
      SELECT 
        a.id_apprenti,
        a.nom,
        a.prenom,
        a.email,
        a.telephone,
        a.date_naissance,
        $1 as type_formation,
        $2 as metier,
        
        -- Moyenne théorique
        COALESCE((
          SELECT AVG(n.note_theorique)
          FROM note n
          WHERE n.id_apprenti = a.id_apprenti
          AND n.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = $3)
        ), 0) as moyenne_theorique,
        
        -- Note pratique
        COALESCE((
          SELECT np.note_pratique
          FROM notepratique np
          WHERE np.id_apprenti = a.id_apprenti
          AND np.id_formation = $3
          LIMIT 1
        ), 0) as note_pratique
        
      FROM apprenti a
      WHERE EXISTS (
        SELECT 1 FROM note n 
        WHERE n.id_apprenti = a.id_apprenti 
        AND n.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = $3)
      )
      ORDER BY a.nom, a.prenom
    `;

    const result = await pool.query(query, [
      formation.type_formation,
      formation.metier,
      id_formation,
    ]);

    const toNumber = (value) => {
      if (value === null || value === undefined) return 0;
      const num = parseFloat(value);
      return isNaN(num) ? 0 : num;
    };

    const apprentisAvecCalculs = result.rows.map((apprenti) => {
      const moyenneTheorique = toNumber(apprenti.moyenne_theorique);
      const notePratique = toNumber(apprenti.note_pratique);

      let moyenneGenerale;
      let detailsCalcul = "";

      if (isFormationDuale) {
        // ✅ Formation duale: (théorique + pratique) / 2
        moyenneGenerale = (moyenneTheorique + notePratique) / 2;
        detailsCalcul = `Duale: (${moyenneTheorique} + ${notePratique}) / 2 = ${moyenneGenerale}`;
      } else {
        // ✅ Autres formations: moyenne théorique seulement
        moyenneGenerale = moyenneTheorique;
        detailsCalcul = `${formation.type_formation}: Théorique = ${moyenneGenerale}`;
      }

      const statutAdmission = moyenneGenerale >= 10 ? "Admis" : "Non admis";
      const eligibleCertificat =
        moyenneGenerale >= 12 ? "Éligible" : "Non éligible";

      console.log(
        `📊 ${apprenti.prenom} ${apprenti.nom}: ${detailsCalcul}, Mention: ${statutAdmission}`
      );

      return {
        ...apprenti,
        moyenne_theorique: moyenneTheorique,
        note_pratique: notePratique,
        moyenne_generale: parseFloat(moyenneGenerale.toFixed(2)),
        statut_admission: statutAdmission,
        eligible_certificat: eligibleCertificat,
      };
    });

    console.log(
      `✅ ${apprentisAvecCalculs.length} apprentis pour "${formation.metier}" (${formation.type_formation})`
    );

    res.json(apprentisAvecCalculs);
  } catch (error) {
    console.error("❌ Erreur récupération apprentis par formation:", error);
    res.status(500).json({
      error: "Erreur lors de la récupération des apprentis",
      details: error.message,
    });
  }
});
module.exports = router;
