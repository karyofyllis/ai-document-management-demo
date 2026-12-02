// Decorators record metadata on load, so the polyfill must come first
import "reflect-metadata"

export { inject, injectable } from "inversify"
