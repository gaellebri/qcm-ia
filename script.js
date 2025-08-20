// Configuration globale
const QUIZ_CONFIG = {
    duration: 15 * 60, // 15 minutes en secondes
    questionsCount: 30,
    storageKey: 'qcm-ia-session'
};

// État global de l'application
let quizState = {
    student: null,
    questions: [],
    currentQuestionIndex: 0,
    responses: [],
    startTime: null,
    endTime: null,
    timeRemaining: QUIZ_CONFIG.duration,
    timerInterval: null,
    isCompleted: false
};

// Initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', () => {
    checkExistingSession();
    loadQuestions();
});

// Vérifier si une session existe déjà
function checkExistingSession() {
    const existingSession = localStorage.getItem(QUIZ_CONFIG.storageKey);
    if (existingSession) {
        const session = JSON.parse(existingSession);
        if (session.isCompleted) {
            showAlreadyCompletedMessage();
        } else {
            // Reprendre la session en cours
            quizState = session;
            if (quizState.student) {
                startQuiz();
            }
        }
    }
}

// Afficher le message si déjà complété
function showAlreadyCompletedMessage() {
    document.body.innerHTML = `
        <div class="container">
            <div class="card text-center">
                <h2>Session déjà complétée</h2>
                <p>Vous avez déjà participé à ce QCM.</p>
                <p>Une seule tentative est autorisée.</p>
            </div>
        </div>
    `;
}

// Charger les questions depuis le fichier JSON
async function loadQuestions() {
    try {
        const response = await fetch('questions.json');
        const data = await response.json();
        quizState.questions = shuffleArray(data.questions);
    } catch (error) {
        console.error('Erreur lors du chargement des questions:', error);
        alert('Erreur lors du chargement des questions. Veuillez rafraîchir la page.');
    }
}

// Mélanger un tableau (Fisher-Yates)
function shuffleArray(array) {
    const newArray = [...array];
    for (let i = newArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
}

// Gérer la soumission du formulaire de connexion
function handleLogin(event) {
    event.preventDefault();
    
    const nom = document.getElementById('nom').value.trim();
    const prenom = document.getElementById('prenom').value.trim();
    const groupe = document.getElementById('groupe').value.trim();
    
    if (!nom || !prenom || !groupe) {
        alert('Veuillez remplir tous les champs');
        return;
    }
    
    quizState.student = { nom, prenom, groupe };
    quizState.startTime = new Date().toISOString();
    
    saveState();
    startQuiz();
}

// Démarrer le quiz
function startQuiz() {
    renderQuizInterface();
    startTimer();
    showQuestion();
}

// Afficher l'interface du quiz
function renderQuizInterface() {
    document.body.innerHTML = `
        <div class="timer-container">
            <span>⏱️</span>
            <span class="timer" id="timer">${formatTime(quizState.timeRemaining)}</span>
        </div>
        
        <div class="container">
            <div class="progress-container">
                <div class="progress-info">
                    <span>Question <span id="current-question">${quizState.currentQuestionIndex + 1}</span>/30</span>
                    <span>Score: <span id="current-score">0</span>/30</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" id="progress-fill" style="width: ${(quizState.currentQuestionIndex / QUIZ_CONFIG.questionsCount) * 100}%"></div>
                </div>
            </div>
            
            <div class="card" id="question-card">
                <!-- Le contenu de la question sera inséré ici -->
            </div>
        </div>
    `;
}

// Démarrer le timer
function startTimer() {
    quizState.timerInterval = setInterval(() => {
        quizState.timeRemaining--;
        updateTimerDisplay();
        
        if (quizState.timeRemaining <= 0) {
            clearInterval(quizState.timerInterval);
            endQuiz();
        }
        
        saveState();
    }, 1000);
}

// Mettre à jour l'affichage du timer
function updateTimerDisplay() {
    const timerElement = document.getElementById('timer');
    timerElement.textContent = formatTime(quizState.timeRemaining);
    
    // Ajouter des classes pour le style
    if (quizState.timeRemaining <= 60) {
        timerElement.classList.add('danger');
    } else if (quizState.timeRemaining <= 300) {
        timerElement.classList.add('warning');
    }
}

// Formater le temps en MM:SS
function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// Afficher une question
function showQuestion() {
    const question = quizState.questions[quizState.currentQuestionIndex];
    const questionCard = document.getElementById('question-card');
    
    // Mélanger les options de réponse
    const shuffledOptions = question.type === 'vrai-faux' 
        ? question.options 
        : shuffleArray([...question.options]);
    
    questionCard.innerHTML = `
        <div class="question-header">
            <h2>Question ${quizState.currentQuestionIndex + 1}</h2>
            <span class="difficulty ${question.difficulty}">${question.difficulty}</span>
        </div>
        
        <p class="question-text">${question.question}</p>
        
        <div class="options" id="options-container">
            ${shuffledOptions.map((option, index) => `
                <div class="option" data-index="${question.options.indexOf(option)}" onclick="selectOption(this)">
                    <span class="option-letter">${String.fromCharCode(65 + index)}</span>
                    <span>${option}</span>
                </div>
            `).join('')}
        </div>
        
        <div class="text-center mt-3" id="button-container">
            <button class="btn btn-primary" id="validate-btn" onclick="validateAnswer()" disabled>
                ✓ Valider ma réponse
            </button>
        </div>
        
        <div id="feedback-container"></div>
    `;
}

// Sélectionner une option
function selectOption(element) {
    // Si déjà validé, ne rien faire
    if (element.classList.contains('disabled')) return;
    
    // Désélectionner toutes les options
    document.querySelectorAll('.option').forEach(opt => {
        opt.classList.remove('selected');
    });
    
    // Sélectionner l'option cliquée
    element.classList.add('selected');
    
    // Activer le bouton de validation
    document.getElementById('validate-btn').disabled = false;
}

// Valider la réponse
function validateAnswer() {
    const selectedOption = document.querySelector('.option.selected');
    if (!selectedOption) return;
    
    const question = quizState.questions[quizState.currentQuestionIndex];
    const selectedIndex = parseInt(selectedOption.dataset.index);
    const isCorrect = selectedIndex === question.correct;
    
    // Enregistrer la réponse
    quizState.responses.push({
        questionId: question.id,
        answered: selectedIndex,
        correct: question.correct,
        isCorrect: isCorrect
    });
    
    // Afficher le feedback
    showFeedback(isCorrect, question);
    
    // Désactiver les options
    document.querySelectorAll('.option').forEach(opt => {
        opt.classList.add('disabled');
        opt.onclick = null;
    });
    
    // Marquer la bonne réponse
    document.querySelectorAll('.option').forEach(opt => {
        if (parseInt(opt.dataset.index) === question.correct) {
            opt.classList.add('correct');
        } else if (opt === selectedOption && !isCorrect) {
            opt.classList.add('incorrect');
        }
    });
    
    // Mettre à jour le score
    updateScore();
    
    // Sauvegarder l'état
    saveState();
    
    // Remplacer le bouton de validation par le bouton suivant
    const buttonContainer = document.getElementById('button-container');
    if (quizState.currentQuestionIndex < quizState.questions.length - 1) {
        buttonContainer.innerHTML = `
            <button class="btn btn-secondary" onclick="nextQuestion()">
                ➡️ Question suivante
            </button>
        `;
    } else {
        buttonContainer.innerHTML = `
            <button class="btn btn-primary" onclick="endQuiz()" style="background: linear-gradient(135deg, var(--success), var(--turquoise));">
                🏁 Terminer le QCM
            </button>
        `;
    }
}

// Afficher le feedback
function showFeedback(isCorrect, question) {
    const feedbackContainer = document.getElementById('feedback-container');
    feedbackContainer.innerHTML = `
        <div class="feedback ${isCorrect ? 'correct' : 'incorrect'} fade-in">
            <h3>
                <span class="feedback-icon">${isCorrect ? '✅' : '❌'}</span>
                ${isCorrect ? 'Correct !' : 'Incorrect'}
            </h3>
            <p>${question.explanation}</p>
        </div>
    `;
}

// Mettre à jour le score
function updateScore() {
    const correctAnswers = quizState.responses.filter(r => r.isCorrect).length;
    document.getElementById('current-score').textContent = correctAnswers;
}

// Passer à la question suivante
function nextQuestion() {
    quizState.currentQuestionIndex++;
    updateProgressBar();
    showQuestion();
}

// Mettre à jour la barre de progression
function updateProgressBar() {
    const progress = ((quizState.currentQuestionIndex + 1) / QUIZ_CONFIG.questionsCount) * 100;
    document.getElementById('progress-fill').style.width = `${progress}%`;
    document.getElementById('current-question').textContent = quizState.currentQuestionIndex + 1;
}

// Terminer le quiz
function endQuiz() {
    clearInterval(quizState.timerInterval);
    quizState.endTime = new Date().toISOString();
    quizState.isCompleted = true;
    
    const timeElapsed = QUIZ_CONFIG.duration - quizState.timeRemaining;
    const score = quizState.responses.filter(r => r.isCorrect).length;
    
    // Sauvegarder les résultats finaux
    saveState();
    saveResults();
    
    // Afficher les résultats
    showResults(score, timeElapsed);
}

// Afficher les résultats
function showResults(score, timeElapsed) {
    const percentage = Math.round((score / QUIZ_CONFIG.questionsCount) * 100);
    const grade = getGrade(percentage);
    
    document.body.innerHTML = `
        <div class="container">
            <div class="card results-container">
                <h1>QCM Terminé !</h1>
                
                <div class="score-display">${score}/30</div>
                
                <div class="score-details">
                    <div class="score-card">
                        <h3>Pourcentage</h3>
                        <p>${percentage}%</p>
                    </div>
                    <div class="score-card">
                        <h3>Temps écoulé</h3>
                        <p>${formatTime(timeElapsed)}</p>
                    </div>
                    <div class="score-card">
                        <h3>Appréciation</h3>
                        <p>${grade}</p>
                    </div>
                </div>
                
                <p class="mt-3">Vos résultats ont été enregistrés.</p>
                <p>Merci pour votre participation !</p>
            </div>
        </div>
    `;
}

// Obtenir l'appréciation selon le score
function getGrade(percentage) {
    if (percentage >= 90) return 'Excellent !';
    if (percentage >= 80) return 'Très bien !';
    if (percentage >= 70) return 'Bien';
    if (percentage >= 60) return 'Satisfaisant';
    if (percentage >= 50) return 'Passable';
    return 'À améliorer';
}

// Sauvegarder l'état actuel
function saveState() {
    localStorage.setItem(QUIZ_CONFIG.storageKey, JSON.stringify(quizState));
}

// Sauvegarder les résultats pour l'admin
function saveResults() {
    const results = {
        student: quizState.student,
        date: quizState.startTime,
        endTime: quizState.endTime,
        responses: quizState.responses,
        score: quizState.responses.filter(r => r.isCorrect).length,
        timeElapsed: QUIZ_CONFIG.duration - quizState.timeRemaining,
        questions: quizState.questions.map(q => ({
            id: q.id,
            question: q.question,
            correct: q.correct
        }))
    };
    
    // Récupérer les résultats existants
    let allResults = JSON.parse(localStorage.getItem('qcm-ia-results') || '[]');
    allResults.push(results);
    localStorage.setItem('qcm-ia-results', JSON.stringify(allResults));
}

// Fonction utilitaire pour l'export CSV (sera utilisée dans admin.js)
function exportToCSV(data) {
    const headers = ['Nom', 'Prénom', 'Groupe', 'Date', 'Score', 'Temps'];
    for (let i = 1; i <= 30; i++) {
        headers.push(`Q${i}`);
    }
    
    const rows = data.map(result => {
        const row = [
            result.student.nom,
            result.student.prenom,
            result.student.groupe,
            new Date(result.date).toLocaleString('fr-FR'),
            `${result.score}/30`,
            formatTime(result.timeElapsed)
        ];
        
        // Ajouter les réponses
        for (let i = 0; i < 30; i++) {
            const response = result.responses[i];
            row.push(response ? (response.isCorrect ? 'Correct' : 'Incorrect') : 'Non répondu');
        }
        
        return row;
    });
    
    const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `resultats_qcm_ia_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
}