# Audio

The call player in the AI phone dispatcher card uses these two files.

- `dispatcher-call.mp3`: a real test call to the dispatcher I built for towing companies. The client's company name is covered by a short beep in two places. Nothing else was cut.
- `dispatcher-call-wave.json`: how loud the call is, 20 numbers per second. The player draws one bar per number, so the wave you see is the real recording. `tools/make-call-wave.py` makes it.

Requests for these files go through `worker.js`, which sends the recording in pieces so it plays on iPhones.
