# claude-code-mods

Mods for Claude Code.

## waiting-walker

While Claude waits for a background job (a long test run, a build), Claude's orange pixel mascot walks back and forth above the prompt, with the job's name and a timer. When the job finishes it hops, says "✅ … finished", and disappears a few seconds later.

![Claude's orange pixel mascot walking back and forth beside "Claude is waiting…", the job's name and its timer](docs/waiting-walker.svg)

In the terminal:

![In the terminal: Claude's block-character mascot walks back and forth above the prompt beside "Claude is waiting…", the job's name and its timer, then hops when the job has finished](docs/waiting-walker-terminal.svg)

- VS Code and the desktop app: the animated mascot.
- Terminal: the same pixel mascot in block characters walks back and forth too, steps, looks where it is going, blinks at each end and hops when the job is done, with the same job list and timer.
- VS Code and the desktop app respect "reduce motion": the mascot stands still. The terminal walk does not, as Claude Code does not pass that setting to this kind of hook.

### Install

At the prompt of a terminal session of Claude Code:

```
/plugin install waiting-walker --marketplace johnelro/claude-code-mods
```

Answer `y` to add the marketplace, then press Enter to install it for your user (all your projects).

From a shell:

```
claude plugin install waiting-walker --marketplace johnelro/claude-code-mods
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `johnelro/claude-code-mods`, then Add plugin.

Needs a recent Claude Code (one that runs plugin hooks modules). Once installed it also shows in the VS Code extension.

### Remove

```
/plugin uninstall waiting-walker
```
