<div align="center">
<img src="desktop/docs/assets/logo.png" width="88" alt="HikibiBox">

# HikibiBox

**Your music. Your space. Your pace.**

[Español](README.md) · English

[Download for Windows](https://box-hibi.github.io/Hikibi-Box/) · [Releases](https://github.com/Box-Hibi/Hikibi-Box/releases) · [Discord community](https://discord.gg/4P532p78KM)
</div>

HikibiBox is a Windows music app created and maintained by one developer with assistance from AI. Enjoy music without in-app advertising, organize playlists and personalize your player.

**Currently in beta.** Listening without an account is supported; Google sign-in is optional.

![HikibiBox library and player on Windows](desktop/docs/assets/hikibibox-windows.png)

*An actual Windows app screenshot with a customized theme. Appearance depends on your settings.*

![Light theme settings](desktop/docs/assets/settings-light.png)

*Actual interface captured during visual tests, not real social accounts.*

## Music and personalization

- Search for music, manage the queue, create playlists and save favorites.
- Download available tracks for offline listening and manage local downloads.
- Customize themes, colors and typography.
- Display synchronized lyrics when the source provides them.
- Connect Google and link a profile through Supabase, or keep listening locally.

Availability depends on the source. Respect the rights and terms that apply to the content.

## Friends and profiles

Editable profiles, friend requests and friend lists are connected to Supabase. The app supports sending, accepting, rejecting and cancelling requests, and removing friends. **End-to-end validation with two real accounts remains pending.**

Chat, sharing songs and playlists through messages, and live social presence are still pending integration. They are not completed features of this beta.

## Install

Download the Windows x64 installer from the [official page](https://box-hibi.github.io/Hikibi-Box/), follow its steps and choose local use or optional Google sign-in. Read the release notes for version-specific checks and limitations.

## Development and integrations

Desktop source lives in [`desktop/`](desktop/), using Tauri 2, Rust, React 19 and TypeScript. Supabase provides authentication, profile and friendship services. The audio helper uses yt-dlp; see its [notices](desktop/tools/audio/NOTICE.md) and the [technical documentation](desktop/README.md).

Real `.env` files and private keys are excluded from Git. Developers configure the variables listed in `.env.example` locally.

## Licenses and preserved notices

The repository retains its [GPL-3.0 LICENSE](LICENSE), [desktop dependency licenses](desktop/licenses/) and [audio engine notices](desktop/tools/audio/NOTICE.md). This presentation does not replace those terms or impose restrictions inconsistent with them. Separate provenance review is required before assigning different terms to original assets.

The existing [credit notices](README.md#créditos-conservados) remain available in the main README. They describe the provenance of included materials, not the current HikibiBox interface or feature list.
