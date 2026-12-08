Contributing to WageBridge

Thank you for your interest in contributing to WageBridge! We welcome bug fixes, improvements, documentation updates, accessibility enhancements, and new features.

Getting Started

1. Make sure you have Git and Node.js 20 or later installed.
2. Fork the WageBridge repository.
3. Clone your fork to your computer.
4. Install dependencies:

npm install

5. Run the test suite:

npm test

Choosing an Issue

- Browse the open GitHub issues.
- Choose an issue that matches your skills and experience.
- Comment on the issue to let the maintainers know you would like to work on it.
- Wait for confirmation before starting work if the issue needs assignment.

Please avoid working on an issue that another contributor is already handling.

Creating a Branch

Create a separate branch for your contribution:

git checkout -b feature/short-description

For bug fixes, you can use:

git checkout -b fix/short-description

Making Changes

- Keep changes focused on the issue you're addressing.
- Follow the existing project structure and coding style.
- Write or update tests when appropriate.
- Avoid introducing unnecessary dependencies.
- Never commit passwords, API keys, wallet secret keys, recovery phrases, or other sensitive information.
- Keep all Stellar payment development and testing on Testnet unless explicitly approved otherwise.

Testing

Before submitting your changes, run:

npm test

Check that your changes do not break existing functionality.

If you add a new feature, include relevant tests and explain how you tested it.

Submitting a Pull Request

1. Commit your changes:

git add .
git commit -m "Describe your changes"

2. Push your branch:

git push origin feature/short-description

3. Open a Pull Request against the "main" branch of the original WageBridge repository.
4. Link the related issue in your PR description using "Closes #ISSUE_NUMBER".
5. Explain what changed, why it was needed, and how you tested it.

Pull Request Guidelines

A good pull request should:

- Address one issue or closely related task.
- Include a clear title and description.
- Reference the relevant GitHub issue.
- Include test results or testing instructions.
- Avoid unrelated changes.

Maintainers may request changes before merging.

Reporting Security Issues

Please do not publish sensitive security vulnerabilities in public GitHub issues.

Read "SECURITY.md" (SECURITY.md) for instructions on reporting security concerns responsibly.

Important Project Notice

WageBridge is currently an MVP.

- Payroll records are stored locally in the browser.
- Stellar payment functionality is intended for Testnet evaluation.
- The project is not yet designed for production payroll processing.
- Never use real employee financial information or expose wallet secrets during development.

Thank you for helping make WageBridge better!
