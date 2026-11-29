import type { PergamonIssue, PergamonValidationOptions } from './types.js';
export declare const DEFAULT_ELEMENT_TYPES: string[];
export declare function formatPergamonIssues(issues: PergamonIssue[]): string;
export declare function validatePergamon(config: unknown, options?: PergamonValidationOptions): PergamonIssue[];
