const toolbox = document.getElementById("toolbox");
const dropzone = document.getElementById("dropzone");
const placeholder = document.getElementById("dropzonePlaceholder");
const feedback = document.getElementById("feedback");
const runButton = document.getElementById("runButton");
const checkButton = document.getElementById("checkButton");
const generateButton = document.getElementById("generateButton");
const unlockCopyButton = document.getElementById("unlockCopyButton");
const copyCodeButton = document.getElementById("copyCodeButton");
const resetButton = document.getElementById("resetButton");
const lcdLine1 = document.getElementById("lcdLine1");
const lcdLine2 = document.getElementById("lcdLine2");
const pinPreview = document.getElementById("pinPreview");
const servoLock = document.getElementById("servoLock");
const safeDoor = document.getElementById("safeDoor");
const eventLog = document.getElementById("eventLog");
const keypad = document.getElementById("keypad");
const blockTemplate = document.getElementById("workspaceBlockTemplate");
const codePreview = document.getElementById("codePreview");

const PASSWORD = "1234";
const COPY_PASSWORD = "iyaboleh";
const REQUIRED_SEQUENCE = [
  "lcd-message",
  "read-keypad",
  "check-pin",
  "open-servo",
  "reset-screen"
];

let draggedToolType = null;
let draggedWorkspaceBlock = null;
let keypadInput = "";
let activeProgram = [];
let generatedCode = "";
let copyUnlocked = false;

initializeToolbox();
initializeDropzone();
initializeButtons();
initializeKeypad();
initializeCodePreview();
shuffleToolboxBlocks();
setFeedback("Susun blok dulu, lalu kita cek apakah logikanya sudah sama seperti brankas Arduino.", "");

function initializeToolbox() {
  toolbox.querySelectorAll(".block").forEach((block) => {
    block.addEventListener("dragstart", () => {
      draggedToolType = {
        type: block.dataset.type,
        label: block.dataset.label
      };
    });
  });
}

function shuffleToolboxBlocks() {
  const blocks = [...toolbox.querySelectorAll(".block")];

  for (let index = blocks.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [blocks[index], blocks[randomIndex]] = [blocks[randomIndex], blocks[index]];
  }

  blocks.forEach((block) => {
    toolbox.appendChild(block);
  });
}

function initializeDropzone() {
  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("is-over");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("is-over");
  });

  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("is-over");

    if (draggedWorkspaceBlock) {
      const targetBlock = event.target.closest(".workspace-block");
      if (targetBlock && targetBlock !== draggedWorkspaceBlock) {
        dropzone.insertBefore(draggedWorkspaceBlock, targetBlock);
      } else {
        dropzone.appendChild(draggedWorkspaceBlock);
      }
      draggedWorkspaceBlock = null;
      updatePlaceholder();
      return;
    }

    if (!draggedToolType) {
      return;
    }

    addWorkspaceBlock(draggedToolType.type, draggedToolType.label);
    draggedToolType = null;
  });
}

function initializeButtons() {
  checkButton.addEventListener("click", checkSequence);
  runButton.addEventListener("click", runProgram);
  generateButton.addEventListener("click", generateCode);
  unlockCopyButton.addEventListener("click", unlockCopy);
  copyCodeButton.addEventListener("click", copyCode);
  resetButton.addEventListener("click", clearWorkspace);
}

function initializeKeypad() {
  keypad.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-key]");
    if (!button) {
      return;
    }
    handleKeypadInput(button.dataset.key);
  });
}

function initializeCodePreview() {
  codePreview.addEventListener("copy", (event) => {
    if (!copyUnlocked) {
      event.preventDefault();
      setFeedback("Source code bisa dilihat, tapi belum boleh dicopy sebelum password guru dimasukkan.", "error");
    }
  });
}

function addWorkspaceBlock(type, label) {
  const fragment = blockTemplate.content.cloneNode(true);
  const block = fragment.querySelector(".workspace-block");
  const labelElement = fragment.querySelector(".workspace-block__label");
  const removeButton = fragment.querySelector(".workspace-block__remove");

  block.dataset.type = type;
  labelElement.textContent = label;

  block.addEventListener("dragstart", () => {
    draggedWorkspaceBlock = block;
  });

  removeButton.addEventListener("click", () => {
    block.remove();
    updatePlaceholder();
  });

  dropzone.appendChild(fragment);
  updatePlaceholder();
}

function clearWorkspace() {
  dropzone.querySelectorAll(".workspace-block").forEach((block) => block.remove());
  activeProgram = [];
  generatedCode = "";
  copyUnlocked = false;
  updatePlaceholder();
  resetSimulation();
  updateCodePreview("Belum ada code. Susun puzzle dengan benar lalu tekan Generate Code.");
  setFeedback("Area susun sudah dikosongkan. Kita bisa mulai lagi dari awal.", "");
  syncCopyButton();
}

function updatePlaceholder() {
  const hasBlocks = dropzone.querySelector(".workspace-block");
  placeholder.hidden = Boolean(hasBlocks);
}

function getWorkspaceSequence() {
  return [...dropzone.querySelectorAll(".workspace-block")].map((block) => block.dataset.type);
}

function checkSequence() {
  const sequence = getWorkspaceSequence();

  if (sequence.length === 0) {
    setFeedback("Belum ada blok di area susun. Tarik beberapa blok dulu ya.", "error");
    return;
  }

  if (matchesRequiredSequence(sequence)) {
    setFeedback("Urutannya sudah pas. Program ini siap mengendalikan brankas.", "success");
    return;
  }

  const hints = [];
  REQUIRED_SEQUENCE.forEach((item, index) => {
    if (sequence[index] !== item) {
      hints.push(getHintForType(item));
    }
  });

  setFeedback(`Masih belum pas. Coba cek lagi: ${hints.slice(0, 2).join(" ")}`, "error");
}

function runProgram() {
  const sequence = getWorkspaceSequence();
  if (sequence.length === 0) {
    setFeedback("Program belum ada. Susun blok supaya simulator bisa berjalan.", "error");
    return;
  }

  activeProgram = sequence;
  resetSimulation();
  renderProgramBoot(sequence);

  if (matchesRequiredSequence(sequence)) {
    setFeedback("Program aktif. Sekarang coba masukkan PIN di keypad simulator.", "success");
  } else {
    setFeedback("Program jalan, tetapi urutannya belum ideal. Lihat catatan sistem untuk memahami yang terjadi.", "error");
  }
}

function generateCode() {
  const sequence = getWorkspaceSequence();

  if (!matchesRequiredSequence(sequence)) {
    setFeedback("Code hanya bisa digenerate kalau susunan puzzle benar.", "error");
    updateCodePreview("Generate gagal. Susun blok dengan urutan yang benar dulu.");
    generatedCode = "";
    copyUnlocked = false;
    syncCopyButton();
    return;
  }

  generatedCode = buildArduinoCode();
  copyUnlocked = false;
  updateCodePreview(generatedCode);
  syncCopyButton();
  setFeedback("Source code berhasil dibuat. Anak bisa melihatnya, tapi copy masih dikunci.", "success");
}

function unlockCopy() {
  if (!generatedCode) {
    setFeedback("Generate code dulu sebelum membuka izin copy.", "error");
    return;
  }

  const answer = window.prompt("Masukkan password guru untuk membuka copy code:");
  if (answer === null) {
    return;
  }

  if (answer === COPY_PASSWORD) {
    copyUnlocked = true;
    syncCopyButton();
    setFeedback("Password benar. Tombol Copy Code sekarang aktif.", "success");
    return;
  }

  copyUnlocked = false;
  syncCopyButton();
  setFeedback("Password salah. Copy code tetap dikunci.", "error");
}

async function copyCode() {
  if (!copyUnlocked || !generatedCode) {
    setFeedback("Copy code belum diizinkan.", "error");
    return;
  }

  try {
    await navigator.clipboard.writeText(generatedCode);
    setFeedback("Source code berhasil dicopy.", "success");
  } catch (error) {
    setFeedback("Clipboard gagal diakses. Coba lagi di browser yang mengizinkan clipboard.", "error");
  }
}

function renderProgramBoot(sequence) {
  const logs = [];

  if (sequence.includes("lcd-message")) {
    lcdLine1.textContent = "Masukkan PIN:";
    logs.push("LCD siap menampilkan pesan awal.");
  } else {
    lcdLine1.textContent = "LCD belum diatur";
    logs.push("Blok LCD belum ada, jadi pengguna bingung harus mulai dari mana.");
  }

  if (sequence.includes("read-keypad")) {
    logs.push("Keypad aktif dan siap menerima tombol.");
  } else {
    logs.push("Keypad belum dibaca oleh program.");
  }

  if (sequence.includes("check-pin")) {
    logs.push("Program tahu kapan harus membandingkan input dengan password.");
  } else {
    logs.push("Tidak ada blok cek PIN, jadi program tidak bisa memutuskan benar atau salah.");
  }

  if (sequence.includes("open-servo")) {
    logs.push("Servo bisa membuka kunci saat kondisi benar.");
  } else {
    logs.push("Blok servo belum ada, jadi pintu tidak akan terbuka.");
  }

  if (sequence.includes("reset-screen")) {
    logs.push("Setelah selesai, layar bisa kembali ke kondisi awal.");
  } else {
    logs.push("Tidak ada reset layar, jadi tampilan bisa membingungkan saat mencoba ulang.");
  }

  writeLog(logs);
}

function handleKeypadInput(key) {
  if (activeProgram.length === 0) {
    setFeedback("Tekan Jalankan dulu supaya simulator memakai blok yang sudah disusun.", "error");
    return;
  }

  if (!activeProgram.includes("read-keypad")) {
    setFeedback("Program ini belum punya blok membaca keypad, jadi tombol tidak diproses.", "error");
    appendLog("Tombol ditekan, tapi program tidak membaca keypad.");
    return;
  }

  if (key === "*") {
    keypadInput = "";
    pinPreview.textContent = "-";

    if (activeProgram.includes("clear-input")) {
      lcdLine1.textContent = "Masukkan PIN:";
      lcdLine2.innerHTML = "&nbsp;";
      appendLog("Input dihapus dengan tombol *.");
      setFeedback("Input berhasil dihapus. Anak bisa mencoba PIN lagi dari awal.", "success");
    } else {
      appendLog("Tombol * ditekan, tetapi program tidak punya blok hapus input.");
      setFeedback("Tombol * ditekan, tapi blok hapus input belum disusun.", "error");
    }
    return;
  }

  if (key === "#") {
    processSubmit();
    return;
  }

  if (!/^\d$/.test(key)) {
    appendLog(`Tombol ${key} tidak dipakai dalam PIN brankas.`);
    return;
  }

  keypadInput += key;
  pinPreview.textContent = keypadInput;
  lcdLine2.textContent = keypadInput;
  appendLog(`Angka ${key} dimasukkan ke input PIN.`);
}

function processSubmit() {
  if (!activeProgram.includes("check-pin")) {
    setFeedback("Tidak ada blok cek PIN, jadi tombol # belum bisa membandingkan password.", "error");
    appendLog("Tombol # ditekan, tetapi program tidak tahu cara memeriksa PIN.");
    return;
  }

  if (keypadInput === PASSWORD) {
    lcdLine1.textContent = "PIN Benar";
    lcdLine2.innerHTML = "&nbsp;";
    appendLog("PIN cocok dengan password 1234.");

    if (activeProgram.includes("open-servo")) {
      servoLock.classList.add("is-open");
      safeDoor.classList.add("is-open");
      safeDoor.querySelector(".door-text").textContent = "TERBUKA";
      setFeedback("PIN benar. Servo membuka kunci seperti di proyek Arduino.", "success");
      appendLog("Servo bergerak ke posisi buka dan pintu brankas terbuka.");
    } else {
      setFeedback("PIN benar, tetapi tidak ada blok servo untuk membuka brankas.", "error");
      appendLog("PIN benar, namun pintu tetap tertutup karena blok servo belum disusun.");
    }
  } else {
    lcdLine1.textContent = "PIN Salah!";
    lcdLine2.innerHTML = "&nbsp;";
    setFeedback("PIN salah. Brankas tetap terkunci.", "error");
    appendLog("PIN tidak cocok, sehingga akses ditolak.");
  }

  keypadInput = "";
  pinPreview.textContent = "-";

  if (activeProgram.includes("reset-screen")) {
    window.setTimeout(() => {
      lcdLine1.textContent = "Masukkan PIN:";
      lcdLine2.innerHTML = "&nbsp;";
      if (safeDoor.classList.contains("is-open")) {
        window.setTimeout(() => {
          servoLock.classList.remove("is-open");
          safeDoor.classList.remove("is-open");
          safeDoor.querySelector(".door-text").textContent = "TERKUNCI";
          appendLog("Servo kembali ke posisi tutup setelah jeda singkat.");
        }, 1200);
      }
    }, 1400);
    appendLog("Program menyiapkan reset layar untuk percobaan berikutnya.");
  }
}

function resetSimulation() {
  keypadInput = "";
  lcdLine1.textContent = "Masukkan PIN:";
  lcdLine2.innerHTML = "&nbsp;";
  pinPreview.textContent = "-";
  servoLock.classList.remove("is-open");
  safeDoor.classList.remove("is-open");
  safeDoor.querySelector(".door-text").textContent = "TERKUNCI";
  writeLog(["Simulator direset."]);
}

function matchesRequiredSequence(sequence) {
  if (sequence.length < REQUIRED_SEQUENCE.length) {
    return false;
  }

  return REQUIRED_SEQUENCE.every((item, index) => sequence[index] === item);
}

function getHintForType(type) {
  const hints = {
    "lcd-message": "Blok pertama sebaiknya memberi instruksi di LCD.",
    "read-keypad": "Setelah itu program harus membaca tombol dari keypad.",
    "check-pin": "Berikutnya program perlu membandingkan input dengan password.",
    "open-servo": "Jika benar, servo harus diberi perintah membuka.",
    "reset-screen": "Terakhir, layar perlu direset agar siap mencoba lagi."
  };

  return hints[type] || "";
}

function updateCodePreview(text) {
  codePreview.textContent = text;
}

function syncCopyButton() {
  copyCodeButton.disabled = !copyUnlocked;
}

function buildArduinoCode() {
  return `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <Keypad.h>
#include <Servo.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo myServo;

const byte ROWS = 4;
const byte COLS = 4;
char keys[ROWS][COLS] = {
  {'1','2','3','A'},
  {'4','5','6','B'},
  {'7','8','9','C'},
  {'*','0','#','D'}
};

byte rowPins[ROWS] = {2, 3, 4, 5};
byte colPins[COLS] = {6, 7, 8, 9};
Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);

String input = "";
String password = "1234";

void setup() {
  delay(100);
  lcd.init();
  lcd.backlight();
  myServo.attach(10);
  myServo.write(0);

  lcd.setCursor(0, 0);
  lcd.print("Masukkan PIN:");
}

void loop() {
  char key = keypad.getKey();

  if (key) {
    if (key == '#') {
      if (input == password) {
        lcd.clear();
        lcd.setCursor(0, 0);
        lcd.print("PIN Benar");
        myServo.write(90);
        delay(3000);
        myServo.write(0);
      } else {
        lcd.clear();
        lcd.setCursor(0, 0);
        lcd.print("PIN Salah!");
        delay(2000);
      }

      input = "";
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Masukkan PIN:");
      lcd.setCursor(0, 1);
      lcd.print("                ");
    } else if (key == '*') {
      input = "";
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Masukkan PIN:");
      lcd.setCursor(0, 1);
      lcd.print("                ");
    } else {
      input += key;
      lcd.setCursor(0, 1);
      lcd.print(input);
    }
  }
}`;
}

function setFeedback(message, variant) {
  feedback.textContent = message;
  feedback.className = "feedback";
  if (variant) {
    feedback.classList.add(variant);
  }
}

function writeLog(items) {
  eventLog.innerHTML = "";
  items.forEach((item) => appendLog(item));
}

function appendLog(item) {
  const entry = document.createElement("li");
  entry.textContent = item;
  eventLog.appendChild(entry);
}
