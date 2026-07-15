// Application State
const state = {
  userName: '',
  selectedSubject: '', // 'robotics' or 'programming'
  questions: [],
  currentQuestionIndex: 0,
  userAnswers: {}, // key: question index, value: selected letter
  score: 0,
  templateImage: null // cached image object
};

// DOM Elements
const welcomeScreen = document.getElementById('welcome-screen');
const quizScreen = document.getElementById('quiz-screen');
const successScreen = document.getElementById('success-screen');
const failureScreen = document.getElementById('failure-screen');

const welcomeForm = document.getElementById('welcome-form');
const userNameInput = document.getElementById('user-name');
const quizCategoryBadge = document.getElementById('quiz-category');
const questionCounter = document.getElementById('question-counter');
const progressBar = document.getElementById('progress-bar');
const questionText = document.getElementById('question-text');
const choicesContainer = document.getElementById('choices-container');
const nextBtn = document.getElementById('next-btn');

const successScoreText = document.getElementById('success-score-text');
const failureScoreText = document.getElementById('failure-score-text');
const certificateCanvas = document.getElementById('certificate-canvas');
const ctx = certificateCanvas.getContext('2d');

const downloadBtn = document.getElementById('download-btn');

const successRestartBtn = document.getElementById('success-restart-btn');
const failureRestartBtn = document.getElementById('failure-restart-btn');

// Initial setup
document.addEventListener('DOMContentLoaded', () => {
  welcomeForm.addEventListener('submit', handleStartQuiz);
  nextBtn.addEventListener('click', handleNextQuestion);
  
  downloadBtn.addEventListener('click', downloadCertificate);
  
  successRestartBtn.addEventListener('click', restartQuiz);
  failureRestartBtn.addEventListener('click', restartQuiz);
});

// Switch screens with animations
function showScreen(screenToShow) {
  const screens = [welcomeScreen, quizScreen, successScreen, failureScreen];
  screens.forEach(screen => {
    if (screen === screenToShow) {
      screen.classList.add('active');
    } else {
      screen.classList.remove('active');
    }
  });
}

// Capitalize words in name
function formatName(name) {
  return name
    .trim()
    .split(/\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

// Start Quiz Handler
async function handleStartQuiz(e) {
  e.preventDefault();
  
  const rawName = userNameInput.value;
  state.userName = formatName(rawName);
  
  const selectedRadio = document.querySelector('input[name="subject"]:checked');
  if (!selectedRadio) return;
  state.selectedSubject = selectedRadio.value;
  
  // Update badge category text
  quizCategoryBadge.textContent = state.selectedSubject === 'programming' ? 'Программирование' : 'Робототехника';
  
  // Fetch questions
  try {
    const response = await fetch('questions.json');
    if (!response.ok) {
      throw new Error('Не удалось загрузить вопросы с сервера.');
    }
    const data = await response.json();
    
    state.questions = data[state.selectedSubject];
    if (!state.questions || state.questions.length === 0) {
      throw new Error('Список вопросов для данного предмета пуст.');
    }
    
    // Reset state variables
    state.currentQuestionIndex = 0;
    state.userAnswers = {};
    state.score = 0;
    state.templateImage = null; // reset cached image
    
    // Pre-load certificate template in the background
    preloadTemplateImage();
    
    // Start quiz view
    showScreen(quizScreen);
    renderQuestion();
  } catch (error) {
    alert(`Ошибка: ${error.message}`);
  }
}

// Pre-load certificate template image for faster rendering later
function preloadTemplateImage() {
  const img = new Image();
  const imagePath = state.selectedSubject === 'programming' 
    ? 'Программирование.png' 
    : 'Робототехника.png';
  img.src = imagePath;
  img.onload = () => {
    state.templateImage = img;
  };
}

// Render current question
function renderQuestion() {
  const question = state.questions[state.currentQuestionIndex];
  
  // Update counter & progress bar
  const total = state.questions.length;
  questionCounter.textContent = `Вопрос ${state.currentQuestionIndex + 1} из ${total}`;
  
  const progressPercent = ((state.currentQuestionIndex + 1) / total) * 100;
  progressBar.style.width = `${progressPercent}%`;
  
  // Update question text
  questionText.textContent = `${state.currentQuestionIndex + 1}. ${question.question}`;
  
  // Clear choices and render new ones
  choicesContainer.innerHTML = '';
  nextBtn.disabled = true;
  nextBtn.textContent = (state.currentQuestionIndex === total - 1) ? 'Завершить тест' : 'Далее';
  
  question.choices.forEach(choice => {
    const choiceEl = document.createElement('div');
    choiceEl.className = 'choice-option';
    
    const letterEl = document.createElement('div');
    letterEl.className = 'choice-letter';
    letterEl.textContent = choice.letter;
    
    const textEl = document.createElement('div');
    textEl.className = 'choice-text';
    textEl.textContent = choice.text;
    
    choiceEl.appendChild(letterEl);
    choiceEl.appendChild(textEl);
    
    // Highlight if already selected
    if (state.userAnswers[state.currentQuestionIndex] === choice.letter) {
      choiceEl.classList.add('selected');
      nextBtn.disabled = false;
    }
    
    // Click behavior
    choiceEl.addEventListener('click', () => {
      // Remove selection from others
      const siblings = choicesContainer.querySelectorAll('.choice-option');
      siblings.forEach(el => el.classList.remove('selected'));
      
      // Select this choice
      choiceEl.classList.add('selected');
      state.userAnswers[state.currentQuestionIndex] = choice.letter;
      nextBtn.disabled = false;
    });
    
    choicesContainer.appendChild(choiceEl);
  });
}

// Next Button Handler
function handleNextQuestion() {
  const total = state.questions.length;
  
  if (state.currentQuestionIndex < total - 1) {
    state.currentQuestionIndex++;
    renderQuestion();
  } else {
    // End of quiz - calculate score
    finishQuiz();
  }
}

// Finish Quiz & Check Score
function finishQuiz() {
  let correctCount = 0;
  state.questions.forEach((q, idx) => {
    const userAnswer = state.userAnswers[idx];
    if (userAnswer === q.correct) {
      correctCount++;
    }
  });
  
  state.score = correctCount;
  const total = state.questions.length;
  const passThreshold = 0.7; // 70%
  const scorePercent = correctCount / total;
  
  if (scorePercent >= passThreshold) {
    // PASS
    successScoreText.textContent = `Вы ответили верно на ${correctCount} из ${total} вопросов (${Math.round(scorePercent * 100)}%).`;
    showScreen(successScreen);
    
    // Render certificate
    drawCertificate();
  } else {
    // FAIL
    failureScoreText.textContent = `Вы ответили верно на ${correctCount} из ${total} вопросов (${Math.round(scorePercent * 100)}%).`;
    showScreen(failureScreen);
  }
}

// Render Certificate inside HTML5 Canvas
function drawCertificate() {
  const fontSize = 40; // 40px text size
  const yOffset = 1002; // positioned slightly above the black line starting at 1008px
  const name = state.userName;
  
  const draw = (img) => {
    // Ensure canvas dimensions match image dimensions
    certificateCanvas.width = img.naturalWidth || img.width;
    certificateCanvas.height = img.naturalHeight || img.height;
    
    // Draw template
    ctx.drawImage(img, 0, 0);
    
    // Configure text styles
    ctx.font = `bold ${fontSize}px "Inter", sans-serif`;
    ctx.fillStyle = '#000000'; // black text color for standard certificates
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    
    // Draw user name (centered horizontally)
    ctx.fillText(name, certificateCanvas.width / 2, yOffset);
  };
  
  if (state.templateImage) {
    draw(state.templateImage);
  } else {
    // Load if not loaded yet
    const img = new Image();
    const imagePath = state.selectedSubject === 'programming' 
      ? 'Программирование.png' 
      : 'Робототехника.png';
    img.src = imagePath;
    img.onload = () => {
      state.templateImage = img;
      draw(img);
    };
    img.onerror = () => {
      ctx.clearRect(0, 0, certificateCanvas.width, certificateCanvas.height);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, certificateCanvas.width, certificateCanvas.height);
      ctx.fillStyle = '#ef4444';
      ctx.font = '24px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Не удалось загрузить шаблон сертификата.', certificateCanvas.width / 2, certificateCanvas.height / 2);
    };
  }
}

// Download certificate as high-quality PNG
function downloadCertificate() {
  try {
    // Get high-res canvas content
    const dataUrl = certificateCanvas.toDataURL('image/png');
    
    // Create download link
    const link = document.createElement('a');
    
    // Generate clean filename
    const cleanName = state.userName.replace(/[^a-zA-Zа-яА-Я0-9]/g, '_');
    const subjectName = state.selectedSubject === 'programming' ? 'Programming' : 'Robotics';
    link.download = `Certificate_${subjectName}_${cleanName}.png`;
    
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    alert('Не удалось скачать сертификат. Убедитесь, что вы запустили приложение через веб-сервер (http://localhost).');
    console.error(error);
  }
}

// Restart Quiz
function restartQuiz() {
  userNameInput.value = '';
  // Uncheck subject selection radios
  const radios = document.querySelectorAll('input[name="subject"]');
  radios.forEach(r => r.checked = false);
  
  showScreen(welcomeScreen);
}
