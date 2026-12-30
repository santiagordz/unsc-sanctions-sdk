# Security

## Reporting a vulnerability

Do not open a public issue for a security vulnerability. Contact the maintainer, Santiago Rodriguez, through the contact details on his GitHub profile: [@santiagordz](https://github.com/santiagordz).

Include a description of the issue, steps to reproduce it, the affected versions, and any suggested fix.

## Notes for users

- The SDK does not require or store credentials or cookies. It downloads the public UNSC Consolidated List XML over HTTPS and keeps a copy in memory for the configured cache TTL.
- If you capture network traffic while debugging, remember that HAR files include full request and response bodies. Do not commit or share them.
