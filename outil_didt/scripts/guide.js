const guideSteps = [
  {
    title: 'Importer et analyser',
    description: 'Collez le contenu d’un mail DI/DT pour extraire automatiquement le numéro, le demandeur, le descriptif et le lien Processmar.',
    note: 'Étape 1 : collecte des données',
    lines: ['guide-line-short', 'guide-line-long', 'guide-line-long', 'guide-line-medium']
  },
  {
    title: 'Vérifier les alertes',
    description: 'Utilisez le tableau de bord pour voir les alertes et pré-alertes, triées par priorité et date de relance.',
    note: 'Étape 2 : suivi des alertes',
    lines: ['guide-line-long', 'guide-line-short', 'guide-line-long', 'guide-line-short']
  },
  {
    title: 'Relancer et tracer',
    description: 'Envoyez vos relances et ajoutez des notes à l’historique pour garder une trace de chaque action.',
    note: 'Étape 3 : relance et historique',
    lines: ['guide-line-short', 'guide-line-medium', 'guide-line-long', 'guide-line-short']
  },
  {
    title: 'Archiver les DI/DT',
    description: 'Passez les dossiers terminés en « Archivée » pour qu’ils soient classés dans la vue archive par année.',
    note: 'Étape 4 : archivage final',
    lines: ['guide-line-long', 'guide-line-long', 'guide-line-medium', 'guide-line-short']
  }
];

const stepCards = document.querySelectorAll('.step-card');
const descriptionTitle = document.querySelector('#guideDescription h2');
const descriptionText = document.querySelector('#guideDescription p');
const noteText = document.querySelector('.guide-note');
const animationLines = document.querySelectorAll('.guide-line');
const prevButton = document.querySelector('#prevStep');
const nextButton = document.querySelector('#nextStep');
let currentStep = 0;

function updateGuide(step) {
  const current = guideSteps[step];
  descriptionTitle.textContent = current.title;
  descriptionText.textContent = current.description;
  noteText.textContent = current.note;
  animationLines.forEach((line, index) => {
    line.className = `guide-line ${current.lines[index]}`;
  });

  stepCards.forEach(card => {
    card.classList.toggle('active', Number(card.dataset.step) === step);
  });
}

prevButton.addEventListener('click', () => {
  currentStep = currentStep > 0 ? currentStep - 1 : guideSteps.length - 1;
  updateGuide(currentStep);
});
nextButton.addEventListener('click', () => {
  currentStep = currentStep < guideSteps.length - 1 ? currentStep + 1 : 0;
  updateGuide(currentStep);
});

updateGuide(currentStep);
