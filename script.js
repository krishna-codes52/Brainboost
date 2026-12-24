const TOTAL_QUESTIONS = 35;

const today =
    new Date().getFullYear() + "-" +
    String(new Date().getMonth() + 1).padStart(2, "0") + "-" +
    String(new Date().getDate()).padStart(2, "0");

const STORAGE_KEY = "brainboost_" + today;
const main = document.querySelector("main");

let quizData = null;
let quizQuestions = [];
let translationRunning = false;

try {
    quizData = JSON.parse(localStorage.getItem(STORAGE_KEY));
} catch (error) {
    quizData = null;
}

// Save daily progress
function saveProgress() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(quizData));
    } catch (error) {
        console.log("Could not save progress:", error);
    }
}

// Safely display text
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// Decode API text
function decodeEntities(value) {
    const textarea = document.createElement("textarea");
    textarea.innerHTML = value;
    return textarea.value;
}

function decodeTriviaText(value) {
    try {
        return decodeEntities(decodeURIComponent(value));
    } catch (error) {
        return decodeEntities(value);
    }
}

// Shuffle options
function shuffle(array) {
    return array
        .map(value => ({ value, sort: Math.random() }))
        .sort((a, b) => a.sort - b.sort)
        .map(item => item.value);
}

function shuffleOptions(correct, incorrect) {
    const options = shuffle([correct, ...incorrect]);

    return {
        options,
        answer: options.indexOf(correct)
    };
}

// Translate one question and its options
async function translateQuestion(question, options) {
    const separator = "ZZZBBSEPZZZ";

    const combined = [question, ...options].join(separator);

    if (combined.length > 450) {
        return {
            hi: "",
            optionsHi: ["", "", "", ""]
        };
    }

    try {
        const params = new URLSearchParams({
            q: combined,
            langpair: "en|hi"
        });

        const response = await fetch(
            "https://api.mymemory.translated.net/get?" + params
        );

        if (!response.ok) {
            throw new Error("Translation request failed");
        }

        const data = await response.json();
        const translated = data.responseData?.translatedText;

        if (!translated) {
            throw new Error("Translation unavailable");
        }

        const parts = decodeEntities(translated).split(separator);

        if (parts.length !== 5) {
            throw new Error("Translation format changed");
        }

        return {
            hi: parts[0].trim(),
            optionsHi: parts.slice(1).map(item => item.trim())
        };

    } catch (error) {
        console.log("Hindi translation unavailable:", error);

        return {
            hi: "",
            optionsHi: ["", "", "", ""]
        };
    }
}

// Get questions quickly from Open Trivia DB
async function fetchQuestions() {
    const url =
        "https://opentdb.com/api.php?amount=35&type=multiple&encode=url3986";

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Question API request failed");
    }

    const data = await response.json();

    if (data.response_code !== 0 || data.results.length !== TOTAL_QUESTIONS) {
        throw new Error("Could not get 35 questions");
    }

    return data.results.map(item => {
        const correct = decodeTriviaText(item.correct_answer);

        const incorrect = item.incorrect_answers.map(
            answer => decodeTriviaText(answer)
        );

        const question = decodeTriviaText(item.question);
        const shuffled = shuffleOptions(correct, incorrect);

        return {
            en: question,
            hi: "",
            options: shuffled.options,
            optionsHi: ["", "", "", ""],
            answer: shuffled.answer
        };
    });
}

// Local questions as backup
function getLocalQuestions() {
    if (
        !Array.isArray(window.questionBank) ||
        window.questionBank.length < TOTAL_QUESTIONS
    ) {
        return [];
    }

    return window.questionBank.slice(0, TOTAL_QUESTIONS).map(q => ({
        ...q,
        hi: q.hi || "",
        optionsHi: q.optionsHi || ["", "", "", ""]
    }));
}

// Update Hindi text without disturbing the quiz
function updateCurrentHindi(index) {
    if (!quizQuestions[index]) return;

    const q = quizQuestions[index];

    if (quizData.index !== index) return;

    const hindiQuestion = document.getElementById("questionHindi");

    if (hindiQuestion) {
        hindiQuestion.textContent = q.hi || "";
    }

    document.querySelectorAll(".optionHindi").forEach((element, i) => {
        element.textContent = q.optionsHi?.[i] || "";
    });
}

// Translate in background using two workers
async function translateMissingQuestions(questions) {
    if (translationRunning) return;

    translationRunning = true;

    let nextIndex = 0;

    async function worker() {
        while (nextIndex < questions.length) {
            const index = nextIndex++;
            const q = questions[index];

            if (
                q.hi &&
                q.optionsHi &&
                q.optionsHi.every(Boolean)
            ) {
                continue;
            }

            const hindi = await translateQuestion(q.en, q.options);

            q.hi = hindi.hi;
            q.optionsHi = hindi.optionsHi;

            saveProgress();
            updateCurrentHindi(index);

            // Small pause to reduce API pressure
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    }

    try {
        await Promise.all([
            worker(),
            worker()
        ]);
    } finally {
        translationRunning = false;
        saveProgress();
    }
}

// Start or resume quiz
async function startQuiz() {
    if (!main) return;

    if (quizData && quizData.completed) {
        quizQuestions = quizData.questions || getLocalQuestions();
        showResult();
        return;
    }

    if (quizData && Array.isArray(quizData.questions)) {
        quizQuestions = quizData.questions;
        showQuestion();

        translateMissingQuestions(quizQuestions);
        return;
    }

    main.innerHTML = `
        <div class="quiz-card">
            <h2>Loading Daily Questions...</h2>
            <p>Getting your questions. Please wait.</p>
        </div>
    `;

    try {
        quizQuestions = await fetchQuestions();

    } catch (error) {
        console.log("Question API unavailable:", error);

        quizQuestions = getLocalQuestions();
    }

    if (quizQuestions.length !== TOTAL_QUESTIONS) {
        main.innerHTML = `
            <div class="quiz-card">
                <h2>Questions unavailable</h2>
                <p>Please try again later.</p>
            </div>
        `;
        return;
    }

    quizData = {
        index: 0,
        answers: [],
        questions: quizQuestions,
        completed: false
    };

    saveProgress();

    // Show quiz immediately
    showQuestion();

    // Hindi translations happen in background
    translateMissingQuestions(quizQuestions);
}

// Display one question
function showQuestion() {
    const index = quizData.index;
    const q = quizQuestions[index];

    if (!q) {
        finishQuiz();
        return;
    }

    q.optionsHi = q.optionsHi || ["", "", "", ""];

    const previous = quizData.answers[index];

    main.innerHTML = `
        <div class="quiz-card">
            <h2>Daily GK Challenge</h2>

            <p>Question ${index + 1} of ${TOTAL_QUESTIONS}</p>

            <div style="background:#ddd;height:8px;border-radius:10px;">
                <div style="
                    background:#2563eb;
                    width:${((index + 1) / TOTAL_QUESTIONS) * 100}%;
                    height:8px;
                    border-radius:10px;
                "></div>
            </div>

            <h3 style="margin-top:25px;">
                ${escapeHTML(q.en)}
            </h3>

            <p id="questionHindi">
                ${escapeHTML(q.hi)}
            </p>

            <div id="options"></div>

            <p id="feedback"></p>

            <div style="
                display:flex;
                gap:10px;
                justify-content:center;
                margin-top:20px;
            ">
                <button id="skipBtn" onclick="skipQuestion()">
                    Skip
                </button>

                <button id="nextBtn" onclick="nextQuestion()" disabled>
                    Next Question
                </button>
            </div>
        </div>
    `;

    const optionsDiv = document.getElementById("options");

    q.options.forEach((option, i) => {
        const button = document.createElement("button");

        button.type = "button";
        button.style.display = "block";
        button.style.width = "100%";
        button.style.margin = "10px 0";
        button.style.padding = "12px";
        button.style.textAlign = "left";
        button.style.whiteSpace = "normal";

        button.innerHTML =
            `<strong>${String.fromCharCode(65 + i)}.</strong> ` +
            `${escapeHTML(option)}` +
            `<br><span class="optionHindi"></span>`;

        button.querySelector(".optionHindi").textContent =
            q.optionsHi[i] || "";

        button.onclick = () => selectAnswer(i);

        optionsDiv.appendChild(button);
    });

    if (previous) {
        lockOptions(previous.selected);

        document.getElementById("nextBtn").disabled = false;
        document.getElementById("skipBtn").disabled = true;

        showFeedback(previous);
    }
}

// Select an answer
function selectAnswer(selected) {
    const index = quizData.index;

    if (quizData.answers[index]) return;

    const q = quizQuestions[index];

    const record = {
        selected,
        correct: selected === Number(q.answer),
        skipped: false
    };

    quizData.answers[index] = record;

    saveProgress();
    lockOptions(selected);
    showFeedback(record);

    document.getElementById("nextBtn").disabled = false;
    document.getElementById("skipBtn").disabled = true;
}

// Lock all options
function lockOptions(selected) {
    document.querySelectorAll("#options button").forEach((button, i) => {
        button.disabled = true;

        if (i === selected) {
            button.style.border = "3px solid white";
        } else {
            button.style.opacity = "0.65";
        }
    });
}

// Show answer feedback
function showFeedback(record) {
    const feedback = document.getElementById("feedback");

    if (!feedback) return;

    if (record.skipped) {
        feedback.textContent = "Skipped: 0 points";
    } else if (record.correct) {
        feedback.textContent = "Correct! +1 point";
    } else {
        feedback.textContent = "Incorrect! -1 point";
    }
}

// Skip current question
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

// Go to next question
function nextQuestion() {
    if (!quizData.answers[quizData.index]) {
        alert("Please select an answer or skip.");
        return;
    }

    quizData.index++;

    if (quizData.index >= TOTAL_QUESTIONS) {
        finishQuiz();
    } else {
        saveProgress();
        showQuestion();
    }
}

// Finish quiz
function finishQuiz() {
    quizData.completed = true;

    saveProgress();
    showResult();
}

// Show final result
function showResult() {
    const answers = quizData.answers || [];

    const correct = answers.filter(a => a && a.correct).length;

    const skipped = answers.filter(a => a && a.skipped).length;

    const wrong = answers.filter(
        a => a && !a.correct && !a.skipped
    ).length;

    const score = correct - wrong;

    let review = "";

    quizQuestions.forEach((q, i) => {
        const a = answers[i];

        if (!a) return;

        const yourAnswer = a.skipped
            ? "Skipped"
            : q.options[a.selected];

        const correctAnswer = q.options[Number(q.answer)];

        review += `
            <div style="
                text-align:left;
                padding:12px;
                margin:12px 0;
                border:1px solid #ccc;
                border-radius:8px;
            ">
                <strong>
                    Q${i + 1}. ${escapeHTML(q.en)}
                </strong>

                ${q.hi ? `<p>${escapeHTML(q.hi)}</p>` : ""}

                <p>
                    Your answer: ${escapeHTML(yourAnswer)}
                </p>

                <p>
                    Correct answer: ${escapeHTML(correctAnswer)}
                </p>

                <p>
                    ${a.correct ? "Correct" : a.skipped ? "Skipped" : "Wrong"}
                </p>
            </div>
        `;
    });

    main.innerHTML = `
        <div class="quiz-card">
            <h2>Quiz Completed!</h2>

            <h1>${score} / 35</h1>

            <p>Correct Answers: ${correct}</p>
            <p>Wrong Answers: ${wrong}</p>
            <p>Skipped Questions: ${skipped}</p>

            <h3>Answer Review</h3>

            ${review}

            <p>Questions provided by Open Trivia DB.</p>

            <p>Come back tomorrow for your next Daily Challenge!</p>
        </div>
    `;
}
