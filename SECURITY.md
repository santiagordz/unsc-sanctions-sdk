# Security

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Reporting a vulnerability

Do not open a public GitHub issue that includes a full exploit or sensitive details.

This repository does not currently have private vulnerability reporting enabled, and no security contact email is published in the project files. Prefer a private channel once the maintainer publishes one. For non-security bugs, use [GitHub Issues](https://github.com/santiagordz/unsc-sanctions-sdk/issues).

## Notes for users

- The SDK does not require or store credentials or cookies. It downloads the public UNSC Consolidated List XML over HTTPS and keeps a copy in memory for the configured cache TTL.
- If you capture network traffic while debugging, remember that HAR files include full request and response bodies. Do not commit or share them.
