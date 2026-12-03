# claude-code-mods

Mods for Claude Code.

## waiting-walker

While Claude waits for a background job (a long test run, a build), Claude's orange pixel mascot walks back and forth above the prompt, with the job's name and a timer. When the job finishes it hops, says "✅ … finished", and disappears a few seconds later.

- VS Code and the desktop app: the animated mascot.
- Terminal: the mascot in block characters walks back and forth too, with the same job list and timer.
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
