# User gateway setup wizards

Admin accounts on the Lenses gateway open **Setup wizards** at `/wizards`.

| Wizard | Path | What it saves |
|---|---|---|
| Connect GitHub | `/wizards/github` | Workspace GitHub username, checked against GitHub, same save as `/account`. |
| Open WebUI browsers | `/wizards/openwebui` | Chrome and Edge marked ready after each browser is signed in at `https://webui.forgedc.net` as the system agent. |
| System agent | `/wizards/agent` | Agent email (default `forge@autowww.org`), that account's GitHub username, and a password. |
| Agent changes | `/wizards/agent/changes` | Public GitHub events for the agent username, plus commits that name the agent email. |

The agent password is written only under the gateway state directory `agent-secrets/`, mode `0600`. Pages never show it again, and it is not sent to GitHub.

**Grant GitHub permission** confirms the agent username with the GitHub API, then records that login as the identity whose changes the wizard lists. Changing the username clears that grant until it is confirmed again.

Market Studio and Fleet admin sign-in may return to `https://granite.forgedc.net`. Fleet admin on Mercury returns to `https://mercury.forgedc.net`. Those origins are on the external finish allowlist with WebUI, MLflow, and MLX.

Open WebUI stays on `https://webui.forgedc.net`. The wizard does not copy a laptop browser profile and does not start Open WebUI on the operator machine.
