# Security Policy

## Supported Versions

Security updates are applied to the latest `main` branch.

## Built-in Security Controls

1. **Vault Sandboxing (Path Traversal Prevention)**:
   - `server/mcpServer.js` canonicalizes every requested note path with `path.resolve` and verifies it resides strictly inside the configured `vaultRoot` directory.
2. **Localhost Binding & CORS**:
   - `server/index.js` binds to `127.0.0.1` by default and restricts CORS to `localhost` and `127.0.0.1` origins so external websites cannot query your local vault API.
3. **HTTP Security Headers**:
   - `helmet` is enabled with a strict Content Security Policy (CSP) and `x-powered-by` disabled.
4. **CI/CD Least-Privilege**:
   - GitHub Actions workflows run with `permissions: contents: read` (and `security-events: write` only for CodeQL).

## Reporting a Vulnerability

If you discover a security vulnerability, please **do not** open a public issue with exploit details. Instead, open a private GitHub Security Advisory on the repository or contact the maintainer directly.
