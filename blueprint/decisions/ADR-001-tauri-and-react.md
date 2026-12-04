# ADR-001: Tauri and React

Status: accepted
Date: 2026-11-22

## Context
A tray app that reads local files and must stay small, fast and private.

## Decision
Tauri 2 with a Rust backend and a React frontend. The webview gets no file, shell or network permissions.

## Alternatives considered
Electron: larger and ships a full Node runtime with broad access.

## Consequences
Every backend command is declared and granted explicitly.

## Source
https://v2.tauri.app
