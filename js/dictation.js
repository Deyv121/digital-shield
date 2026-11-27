let speechModel;
// HU-004 | Grabar audio y transcribirlo en el navegador.
class LocalSpeechRecognition {
    async start() {
        try {
            this.stream = await navigator.mediaDevices.getUserMedia({
                audio: true
            });
            if (this.canceled) {
                this.release();
                return;
            }
            const recorder = this.recorder = new MediaRecorder(this.stream);
            const chunks = [];
            recorder.ondataavailable = event => {
                if (event.data.size)
                    chunks.push(event.data);
            };
            recorder.onerror = () => this.finish('audio-capture');
            recorder.onstop = async () => {
                this.release();
                if (this.canceled || this.finished)
                    return;
                note('Transcribiendo en tu dispositivo. La primera descarga puede tardar.');
                let audio;
                try {
                    audio = new AudioContext({
                        sampleRate: 16000
                    });
                    const decoded = await audio.decodeAudioData(await new Blob(chunks, {
                        type: recorder.mimeType
                    }).arrayBuffer());
                    const mono = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
                    const source = mono.createBufferSource();
                    source.buffer = decoded;
                    source.connect(mono.destination);
                    source.start();
                    const samples = (await mono.startRendering()).getChannelData(0);
                    let voicedFrames = 0;
                    const frameSize = 320;
                    for (let offset = 0; offset + frameSize <= samples.length; offset += frameSize) {
                        let energy = 0;
                        for (let i = offset; i < offset + frameSize; i++)
                            energy += samples[i] ** 2;
                        if (Math.sqrt(energy / frameSize) >= 0.004)
                            voicedFrames++;
                    }
                    if (voicedFrames < 10) {
                        this.finish('no-speech');
                        return;
                    }
                    speechModel ??= import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1')
                        .then(({ pipeline, env }) => {
                        env.allowLocalModels = false;
                        return pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', {
                            device: 'wasm', dtype: 'q8'
                        });
                    }).catch(error => {
                        speechModel = null;
                        throw error;
                    });
                    const transcribe = await speechModel;
                    const { text } = await transcribe(samples, {
                        language: 'spanish', task: 'transcribe', num_beams: 3, repetition_penalty: 1.1
                    });
                    if (!this.canceled) {
                        if (text.trim()) {
                            this.onresult?.({
                                results: [[{
                                            transcript: text
                                        }]]
                            });
                            note('Dictado terminado. Revisa el texto antes de analizar.');
                        }
                        else {
                            this.onerror?.({
                                error: 'no-speech'
                            });
                        }
                    }
                    this.finish();
                }
                catch {
                    this.finish('network');
                }
                finally {
                    if (audio)
                        await audio.close();
                }
            };
            recorder.start();
            this.timer = setTimeout(() => this.stop(), 25000);
            this.onstart?.();
        }
        catch (error) {
            this.finish(error.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture');
        }
    }
    release() {
        clearTimeout(this.timer);
        this.stream?.getTracks().forEach(track => track.stop());
    }
    stop() {
        if (this.recorder?.state === 'recording')
            this.recorder.stop();
    }
    abort() {
        this.canceled = true;
        this.stop();
        this.release();
    }
    finish(error) {
        if (this.finished)
            return;
        this.finished = true;
        this.release();
        if (this.canceled)
            return;
        if (error)
            this.onerror?.({
                error
            });
        this.onend?.();
    }
}
