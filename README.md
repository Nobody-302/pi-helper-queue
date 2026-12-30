# pi-helper-queue

> **Early version.** It works in my tests, but so far only on Windows and with Pi 1.12. If something breaks or is confusing, please [report it](https://github.com/Nobody-302/pi-helper-queue/issues/new/choose). Ideas are welcome too.

For people who run sub-agents on a local model.

A local model server often keeps only one large conversation in its cache. Sub-agents that run side by side push each other out, and each one is then read again from the start on every step. That can take minutes per step. With this extension they take turns: a sub-agent waits before its first request until the one ahead of it is finished.

```bash
pi install git:github.com/Nobody-302/pi-helper-queue
```

Then name the models it is for in `PI_HELPER_QUEUE`, as `provider` or `provider/model`, separated by commas. Without it nothing waits.

```bash
export PI_HELPER_QUEUE="llama-cpp,ollama/qwen3"
```

On Windows: `setx PI_HELPER_QUEUE "llama-cpp"`, then open a new terminal.

The main chat never waits, and neither does a sub-agent's own sub-agent. Works with sub-agents that run inside the same Pi process, such as those of [pi-subagents](https://github.com/tintinweb/pi-subagents). Tested with Pi 1.12.

## Development

`npm install`, then `npm test` and `npm run typecheck`.

## License

MIT
