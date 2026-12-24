// BrainBoost - Daily GK Quiz

const TOTAL_QUESTIONS = 35;
const today = new Date().toLocaleDateString("en-CA");
const STORAGE_KEY = "brainboost_" + today;

let quizQuestions = [];
let quizData = JSON.parse(localStorage.getItem(STORAGE_KEY));

let main = document.querySelector("main");

// Convert question data into a consistent format
function prepareQuestion(q) {
    return {
        english: q.question || q.english || q.questionEnglish || "",
        hindi: q.hindi || q.questionHindi || q.question_hindi || "",
        options: q.options || [],
        optionsHindi: q.optionsHindi || q.hindiOptions || q.options_hindi || [],
        answer: q.answer ?? q.correctAnswer ?? q.correct ?? q.correctIndex
    };
}

// Select the same daily questions for everyone
function getDailyQuestions() {
    const bank = questionBank.map(prepareQuestion);

    if (bank.length < TOTAL_QUESTIONS) {
        alert("Question bank must contain at least 35 questions.");
        return [];
    }

    // Date-based shuffle
    let seed = Number(today.replaceAll("-", ""));
    let shuffled = [...bank];

    for (let i = shuffled.length - 1; i > 0; i--) {
        seed = (seed * 9301 + 49297) % 233280;
        const j = Math.floor((seed / 233280) * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, TOTAL_QUESTIONS);
}

// Save progress
function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(quizData));
}

// Start or resume quiz
function startQuiz() {
    if (quizData && quizData.completed) {
        showResult();
        return;
    }

    if (!quizData) {
        quizQuestions = getDailyQuestions();

        if (quizQuestions.length === 0) return;

        quizData = {
            index: 0,
            answers: [],
            completed: false
        };

        saveProgress();
    } else {
        quizQuestions = getDailyQuestions();
    }

    showQuestion();
}

function showQuestion() {
    const index = quizData.index;
    const q = quizQuestions[index];

    if (!q) {
        finishQuiz();
        return;
    }

    const previousAnswer = quizData.answers[index];

    main.innerHTML = `
        <div class="quiz-card">
            <h2>Daily GK Challenge</h2>
            <p>Question ${index + 1} of ${quizQuestions.length}</p>

            <div style="background:#ddd;height:8px;border-radius:10px;">
                <div style="background:#2563eb;width:${((index + 1) / quizQuestions.length) * 100}%;height:8px;border-radius:10px;"></div>
            </div>

            <h3 style="margin-top:25px;">${escapeHTML(q.english)}</h3>
            <p>${escapeHTML(q.hindi)}</p>

            <div id="options"></div>

            <p id="feedback"></p>

            <div style="display:flex;gap:10px;justify-content:center;margin-top:20px;">
                <button id="skipBtn" onclick="skipQuestion()">Skip</button>
                <button id="nextBtn" onclick="nextQuestion()" disabled>Next Question</button>
            </div>
        </div>
    `;

    const optionsDiv = document.getElementById("options");

    q.options.forEach((option, i) => {
        const hindiOption = q.optionsHindi[i] || "";

        const button = document.createElement("button");
        button.style.display = "block";
        button.style.width = "100%";
        button.style.margin = "10px 0";
        button.style.padding = "12px";
        button.style.textAlign = "left";
        button.style.whiteSpace = "normal";
        button.innerHTML = `
            <strong>${String.fromCharCode(65 + i)}.</strong>
            ${escapeHTML(option)}
            <br>
            <span>${escapeHTML(hindiOption)}</span>
        `;

        button.onclick = () => selectAnswer(i);
        optionsDiv.appendChild(button);
    });

    if (previousAnswer) {
        lockOptions(previousAnswer.selected);
        document.getElementById("nextBtn").disabled = false;
        document.getElementById("skipBtn").disabled = true;
        showFeedback(previousAnswer);
    }
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// Check whether selected option is correct
function isCorrect(selected, answer, options) {
    if (typeof answer === "number") {
        return selected === answer || selected === answer - 1;
    }

    const correctText = String(answer).trim().toLowerCase();
    const selectedText = String(options[selected]).trim().toLowerCase();

    return selectedText === correctText ||
        String.fromCharCode(65 + selected).toLowerCase() === correctText;
}

function selectAnswer(selected) {
    const index = quizData.index;

    if (quizData.answers[index]) return;

    const q = quizQuestions[index];
    const correct = isCorrect(selected, q.answer, q.options);

    const answerRecord = {
        selected: selected,
        correct: correct,
        skipped: false
    };

    quizData.answers[index] = answerRecord;
    saveProgress();

    lockOptions(selected);
    showFeedback(answerRecord);

    document.getElementById("nextBtn").disabled = false;
    document.getElementById("skipBtn").disabled = true;
}

function lockOptions(selected) {
    const buttons = document.querySelectorAll("#options button");

    buttons.forEach((button, i) => {
        button.disabled = true;

        if (i === selected) {
            button.style.border = "2px solid #2563eb";
        }
    });
}

function showFeedback(record) {
    const feedback = document.getElementById("feedback");

    if (record.skipped) {
        feedback.textContent = "Question skipped.";
    } else if (record.correct) {
        feedback.textContent = "Correct! +1 point";
    } else {
        feedback.textContent = "Incorrect! -1 point";
    }
}

function skipQuestion() {
    const index = quizData.index;

    if (quizData.answers[index]) return;

    quizData.answers[index] = {
        selected: null,
        correct: false,
        skipped: true
    };

    saveProgress();
    nextQuestion();
}

function nextQuestion() {
    if (!quizData.answers[quizData.index]) {
        alert("Please select an answer or skip this question.");
        return;
    }

    quizData.index++;

    if (quizData.index >= quizQuestions.length) {
        finishQuiz();
    } else {
        saveProgress();
        showQuestion();
    }
}

function finishQuiz() {
    quizData.completed = true;
    saveProgress();
    showResult();
}

function showResult() {
    const answers = quizData.answers;

    const correct = answers.filter(a => a && a.correct).length;
    const skipped = answers.filter(a => a && a.skipped).length;
    const wrong = answers.filter(a => a && !a.correct && !a.skipped).length;
    const score = correct - wrong;

    let review = "";

    quizQuestions.forEach((q, i) => {
        const a = answers[i];

        if (!a) return;

        const correctAnswer = q.options.find((option, index) =>
            isCorrect(index, q.answer, q.options)
        );

        review += `
            <div style="text-align:left;padding:12px;margin:12px 0;border:1px solid #ccc;border-radius:8px;">
                <strong>Q${i + 1}. ${escapeHTML(q.english)}</strong>
                <p>${escapeHTML(q.hindi)}</p>
                <p>Your answer: ${a.skipped ? "Skipped" : escapeHTML(q.options[a.selected])}</p>
                <p>Correct answer: ${escapeHTML(correctAnswer)}</p>
                <p>${a.correct ? "Correct" : a.skipped ? "Skipped" : "Wrong"}</p>
            </div>
        `;
    });

    main.innerHTML = `
        <div class="quiz-card">
            <h2>Quiz Completed!</h2>
            <h1>${score} / ${TOTAL_QUESTIONS}</h1>
            <p>Correct Answers: ${correct}</p>
            <p>Wrong Answers: ${wrong}</p>
            <p>Skipped Questions: ${skipped}</p>
            <h3>Answer Review</h3>
            ${review}
            <p>Come back tomorrow for your next Daily Challenge!</p>
        </div>
    `;
}

// Restore completed result or homepage
if (quizData && quizData.completed) {
    // Result is shown when Start Quiz is clicked.
}
