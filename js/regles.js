/* Règles d'entraînement F-18, reprises de l'affiche A3 validée le 2026-11-28
   (03 Clubs/Stade Rennais F-18/Règles d'entraînement/). Toute modification de l'affiche se reporte ici. */
window.REGLES = {
  course: {
    1: 'Clarté ou focus technique',
    2: 'Vitesse max avec repos',
    3: 'Haute intensité',
    4: 'Intensité match',
  },
  sternum: 'Tous les tenus : au sternum maximum.',
  combat: {
    1: {
      tenu: 'Toucher deux mains + épaule en contact',
      porteuse: 'Touchée bras tendus : 2 s pour passer, sinon ruck. Touchée avec l\'épaule : plaquage, passage au sol.',
      defenseuse: 'Si la porteuse passe au sol : la défenseuse reste connectée au ruck, un genou au sol.',
      soutien: '+1 défenseuse en connexion sur le ruck simulé avec un genou au sol.',
      ruck: 'Ruck simulé. Pas de grattage, pas de contre-ruck.',
    },
    2: {
      tenu: 'Blocage du haut du corps, sous le ballon. Impact autorisé. En poursuite : à toucher, et on l\'annonce !',
      porteuse: 'Passage en force interdit. Pas de lutte au contact. Au « plaquage » annoncé par le coach : passage au sol.',
      defenseuse: 'Pas d\'arrachage debout. Celle qui « plaque » roule au sol pour se remettre en jeu.',
      soutien: '+1 défenseuse en connexion sur le ruck simulé avec un genou au sol.',
      ruck: 'Zone de ruck simulée. Pas de grattage. Contre-ruck seulement si le coach l\'autorise.',
    },
    3: {
      tenu: 'Plaquage aux jambes. En poursuite : pas de plaquage, toucher dans le dos.',
      porteuse: 'Passage en force interdit. Lutte au contact autorisée. Touchée dans le dos en poursuite : « plaquage » annoncé, passage au sol.',
      defenseuse: 'Après le plaquage : vite se remettre en jeu.',
      soutien: 'Connexion et contest haut. Arrachage autorisé, sans impact.',
      ruck: 'Pas de grattage. Contre-ruck autorisé.',
    },
    4: { tenu: 'Règles match', porteuse: 'Règles match', defenseuse: 'Règles match', soutien: 'Règles match', ruck: 'Règles match' },
  },
  regles: [
    { t: 'Le « oui, mais » est interdit', d: 'Une remarque, je l\'écoute et j\'essaye d\'appliquer le conseil. Si ça n\'a pas fonctionné, je viens en parler au coach après la situation ou en fin d\'entraînement.' },
    { t: 'Chaque transition se fait en trottinant', d: 'Pour aller boire, pour rejoindre un exercice : je trottine.' },
    { t: 'Je m\'engage à 100 % dans l\'intensité demandée', d: 'Ni plus, ni moins : pas de plaquage en intensité 2, pas de simple toucher en intensité 4. Sinon, c\'est la blessure.' },
    { t: 'Je m\'engage à lire les situations et à les communiquer à mes partenaires', d: '' },
  ],
  courtes: ['Pas de « oui, mais »', 'Transitions en trottinant', '100 % dans l\'intensité demandée', 'Lire et communiquer'],
  sanction: 'Une de ces règles non respectée : burpees ou physique dissocié en plus.',
};
