import audio from "audio";
import fs from "fs";
import path from "path";
import readline from "readline";

const SONGS_FOLDER = "./songs";

let songs = [];
let selectedSong = 0;

let currentAudio = null;

let isPlaying = false;
let isPaused = false;

let uiInterval;


function loadSongs() {
    if (!fs.existsSync(SONGS_FOLDER)) {
        console.log("songs folder does not exist.");
        process.exit(1);
    }

    const files = fs.readdirSync(SONGS_FOLDER);

    songs = files
        .filter(file => {
            const extension = path.extname(file).toLowerCase();

            return [
                ".mp3",
                ".wav",
                ".m4a",
                ".flac",
                ".ogg"
            ].includes(extension);
        })
        .map(file => ({
            name: file,
            path: path.join(SONGS_FOLDER, file),
            audio: null
        }));

    if (songs.length === 0) {
        console.log("No songs found in songs folder.");
        process.exit(1);
    }
}

async function loadAudio(song) {

    if (song.audio) {
        return song.audio;
    }

    console.log(`Loading ${song.name}...`);

    const track = audio(song.path);

    await track.ready;

    song.audio = track;

    return track;
}


function formatTime(seconds) {

    if (!seconds || seconds < 0) {
        seconds = 0;
    }

    seconds = Math.floor(seconds);

    const minutes = Math.floor(seconds / 60);

    const remainingSeconds = seconds % 60;

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(remainingSeconds).padStart(2, "0")
    );
}


function createProgressBar(current, duration) {

    const width = 40;

    if (!duration || duration <= 0) {
        return `[${"-".repeat(width)}] 0%`;
    }

    let percentage = current / duration;

    percentage = Math.max(
        0,
        Math.min(1, percentage)
    );

    const filled = Math.floor(
        percentage * width
    );

    const empty = width - filled;

    const bar =
        "#".repeat(filled) +
        "-".repeat(empty);

    return `[${bar}] ${Math.floor(percentage * 100)}%`;
}


function getCurrentPosition() {

    if (!currentAudio) {
        return 0;
    }

    return currentAudio.currentTime || 0;
}


async function playSong(index) {



    stopCurrentSong();

    selectedSong = index;

    const song = songs[selectedSong];

    try {

        currentAudio = await loadAudio(song);


        currentAudio.seek(0);

        currentAudio.play();

        isPlaying = true;
        isPaused = false;



        currentAudio.on("ended", () => {

            isPlaying = false;
            isPaused = false;

            drawUI();
        });

        drawUI();

    } catch (error) {

        console.log(
            "Could not play song:",
            error.message
        );
    }
}


function pauseSong() {

    if (!currentAudio || !isPlaying) {
        return;
    }

    currentAudio.pause();

    isPlaying = false;
    isPaused = true;

    drawUI();
}


function resumeSong() {

    if (!currentAudio || !isPaused) {
        return;
    }

    currentAudio.resume();

    isPlaying = true;
    isPaused = false;

    drawUI();
}


function stopCurrentSong() {

    if (!currentAudio) {
        return;
    }

    currentAudio.stop();

    currentAudio = null;

    isPlaying = false;
    isPaused = false;
}


function selectSong(index) {

    if (index < 0) {
        index = 0;
    }

    if (index >= songs.length) {
        index = songs.length - 1;
    }

    stopCurrentSong();

    selectedSong = index;

    drawUI();
}


function clearScreen() {

    process.stdout.write("\x1b[2J");
    process.stdout.write("\x1b[H");
}


function drawSongList() {

    console.log("Songs:");
    console.log();

    songs.forEach((song, index) => {

        const cursor =
            index === selectedSong
                ? ">"
                : " ";

        let duration = "00:00";

        if (song.audio) {
            duration = formatTime(
                song.audio.duration
            );
        }

        console.log(
            ` ${cursor} ${song.name.padEnd(30)} ${duration}`
        );
    });
}


function drawUI() {

    clearScreen();

    console.log(
        "=============================================="
    );

    console.log(
        "              CLI MUSIC PLAYER"
    );

    console.log(
        "=============================================="
    );

    console.log();

    drawSongList();

    console.log();

    console.log(
        "----------------------------------------------"
    );

    const song = songs[selectedSong];

    console.log(
        `Selected: ${song.name}`
    );

    console.log();

    let currentTime = 0;
    let duration = 0;

    if (currentAudio) {

        currentTime =
            currentAudio.currentTime || 0;

        duration =
            currentAudio.duration || 0;
    }

    console.log(
        createProgressBar(
            currentTime,
            duration
        )
    );

    console.log();

    console.log(
        `${formatTime(currentTime)} / ${formatTime(duration)}`
    );

    console.log();

    if (isPlaying) {

        console.log(
            "STATUS: ▶ PLAYING"
        );

    } else if (isPaused) {

        console.log(
            "STATUS: ⏸ PAUSED"
        );

    } else {

        console.log(
            "STATUS: ■ STOPPED"
        );
    }

    console.log();

    console.log(
        "Controls:"
    );

    console.log(
        "  ↑ / ↓    Navigate songs"
    );

    console.log(
        "  ENTER    Play selected song"
    );

    console.log(
        "  SPACE    Pause / Resume"
    );

    console.log(
        "  Q        Quit"
    );

    process.stdout.write("\x1b[J");
}


function setupKeyboard() {

    readline.emitKeypressEvents(
        process.stdin
    );

    if (process.stdin.isTTY) {
        process.stdin.setRawMode(true);
    }

    process.stdin.on(
        "keypress",
        async (character, key) => {

            if (!key) {
                return;
            }


            if (
                key.name === "q" ||
                key.name === "escape"
            ) {

                shutdown();

                return;
            }


            if (key.name === "up") {

                if (selectedSong > 0) {

                    selectSong(
                        selectedSong - 1
                    );
                }

                return;
            }


            if (key.name === "down") {

                if (
                    selectedSong <
                    songs.length - 1
                ) {

                    selectSong(
                        selectedSong + 1
                    );
                }

                return;
            }


            if (key.name === "return") {

                await playSong(
                    selectedSong
                );

                return;
            }


            if (key.name === "space") {

                if (isPlaying) {

                    pauseSong();

                } else if (isPaused) {

                    resumeSong();
                }

                return;
            }
        }
    );
}


function shutdown() {

    clearInterval(uiInterval);

    stopCurrentSong();

    if (process.stdin.isTTY) {
        process.stdin.setRawMode(false);
    }

    process.stdin.pause();

    clearScreen();

    console.log(
        "Music player closed."
    );

    process.exit(0);
}


loadSongs();

setupKeyboard();

drawUI();


uiInterval = setInterval(() => {

    drawUI();

}, 250);


process.on(
    "SIGINT",
    shutdown
);