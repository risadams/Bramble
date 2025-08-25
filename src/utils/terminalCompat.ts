/**
 * Terminal compatibility utilities for handling different character sets
 * across various terminal environments
 */

export interface CharacterSet {
  // Box drawing characters
  verticalLine: string;
  horizontalLine: string;
  topLeft: string;
  topRight: string;
  bottomLeft: string;
  bottomRight: string;
  teeRight: string;
  teeDown: string;
  
  // Tree/branch characters
  treeBranch: string;
  treeEnd: string;
  treeVertical: string;
  treeSpace: string;
  
  // Progress/bar characters
  blockFull: string;
  blockThreeQuarters: string;
  blockHalf: string;
  blockQuarter: string;
  blockEmpty: string;
  
  // Arrow characters
  arrow: string;
}

export const UNICODE_CHARSET: CharacterSet = {
  verticalLine: '│',
  horizontalLine: '─',
  topLeft: '┌',
  topRight: '┐',
  bottomLeft: '└',
  bottomRight: '┘',
  teeRight: '├',
  teeDown: '┬',
  
  treeBranch: '├── ',
  treeEnd: '└── ',
  treeVertical: '│   ',
  treeSpace: '    ',
  
  blockFull: '█',
  blockThreeQuarters: '▓',
  blockHalf: '▒',
  blockQuarter: '░',
  blockEmpty: ' ',
  
  arrow: '──→'
};

export const ASCII_CHARSET: CharacterSet = {
  verticalLine: '|',
  horizontalLine: '-',
  topLeft: '+',
  topRight: '+',
  bottomLeft: '+',
  bottomRight: '+',
  teeRight: '+',
  teeDown: '+',
  
  treeBranch: '+-- ',
  treeEnd: '+-- ',
  treeVertical: '|   ',
  treeSpace: '    ',
  
  blockFull: '#',
  blockThreeQuarters: '#',
  blockHalf: '*',
  blockQuarter: '.',
  blockEmpty: ' ',
  
  arrow: '-->'
};

export class TerminalCompat {
  private static charset: CharacterSet = UNICODE_CHARSET;
  private static isCompatMode = false;

  /**
   * Detect terminal capabilities and set appropriate character set
   */
  static detectAndSetCharset(): void {
    // Comprehensive platform and terminal detection
    const term = process.env.TERM?.toLowerCase() || '';
    const termProgram = process.env.TERM_PROGRAM?.toLowerCase() || '';
    const platform = process.platform;
    const isVSCode = termProgram.includes('vscode');
    const isWindowsTerminal = !!process.env.WT_SESSION;
    const isWSL = this.isWSL();
    const isMacOS = platform === 'darwin';
    const isLinux = platform === 'linux' && !isWSL;
    const isWindows = platform === 'win32';

    // Enhanced terminal detection
    const supportedTerminals = [
      'xterm-256color',
      'screen-256color',
      'tmux-256color',
      'alacritty',
      'kitty',
      'iterm',
      'hyper'
    ];
    
    const hasGoodUnicodeSupport = 
      isVSCode ||
      isWindowsTerminal ||
      isMacOS ||
      isLinux ||
      isWSL ||
      supportedTerminals.some(t => term.includes(t)) ||
      termProgram.includes('iterm') ||
      termProgram.includes('hyper') ||
      termProgram.includes('warp');

    // Use ASCII mode for problematic environments
    const shouldUseAscii = 
      term === 'dumb' ||
      term === '' ||
      termProgram === 'cmd' ||
      (isWindows && !isWindowsTerminal && !isVSCode) ||
      process.env.CI === 'true' ||
      process.env.BRAMBLE_ASCII === 'true';

    if (shouldUseAscii) {
      this.setAsciiMode();
    } else {
      this.setUnicodeMode();
    }
  }

  /**
   * Detect if running in WSL (Windows Subsystem for Linux)
   */
  private static isWSL(): boolean {
    // Multiple methods to detect WSL
    if (process.env.WSL_DISTRO_NAME || process.env.WSLENV) {
      return true;
    }
    
    // Check for WSL in kernel version (backup method)
    try {
      const { execSync } = require('child_process');
      const release = execSync('uname -r', { encoding: 'utf8' }).toLowerCase();
      return release.includes('microsoft') || release.includes('wsl');
    } catch {
      return false;
    }
  }

  /**
   * Force ASCII character mode for maximum compatibility
   */
  static setAsciiMode(): void {
    this.charset = ASCII_CHARSET;
    this.isCompatMode = true;
  }

  /**
   * Use Unicode characters for rich display
   */
  static setUnicodeMode(): void {
    this.charset = UNICODE_CHARSET;
    this.isCompatMode = false;
  }

  /**
   * Get current character set
   */
  static getCharset(): CharacterSet {
    return this.charset;
  }

  /**
   * Check if running in compatibility mode
   */
  static isCompatibilityMode(): boolean {
    return this.isCompatMode;
  }

  /**
   * Create a progress bar with current character set
   */
  static createProgressBar(value: number, max: number, width: number = 20): string {
    const percentage = Math.max(0, Math.min(1, value / max));
    const filled = Math.floor(percentage * width);
    const empty = width - filled;
    
    return this.charset.blockFull.repeat(filled) + 
           this.charset.blockEmpty.repeat(empty);
  }

  /**
   * Create a horizontal line with current character set
   */
  static createHorizontalLine(width: number): string {
    return this.charset.horizontalLine.repeat(width);
  }

  /**
   * Safely render emoji characters with fallbacks for compatibility
   */
  static safeEmoji(emoji: string, fallback: string): string {
    // Force ASCII mode if explicitly requested
    if (process.env.BRAMBLE_ASCII === 'true') {
      return fallback;
    }

    // Check compatibility mode first
    if (this.isCompatMode) {
      return fallback;
    }

    // Platform-specific emoji support detection
    const platform = process.platform;
    const term = process.env.TERM?.toLowerCase() || '';
    const termProgram = process.env.TERM_PROGRAM?.toLowerCase() || '';

    // Good emoji support on these platforms/terminals
    const hasEmojiSupport = 
      platform === 'darwin' || // macOS has excellent emoji support
      this.isWSL() || // WSL usually has good Unicode support
      !!process.env.WT_SESSION || // Windows Terminal
      termProgram.includes('vscode') ||
      termProgram.includes('iterm') ||
      termProgram.includes('hyper') ||
      termProgram.includes('warp') ||
      term.includes('xterm-256color') ||
      term.includes('screen-256color') ||
      term.includes('tmux-256color') ||
      term === 'alacritty' ||
      term === 'kitty';

    // Poor emoji support - use fallback
    const hasPooreEmojiSupport = 
      term === 'dumb' ||
      term === 'linux' ||
      termProgram === 'cmd' ||
      process.env.CI === 'true' ||
      (platform === 'win32' && !process.env.WT_SESSION && !termProgram.includes('vscode'));

    if (hasPooreEmojiSupport) {
      return fallback;
    }

    return hasEmojiSupport ? emoji : fallback;
  }

  /**
   * Safely render title with emoji
   */
  static safeTitle(emoji: string, title: string, fallback: string = ''): string {
    const emojiPart = this.safeEmoji(emoji, fallback);
    return emojiPart ? `${emojiPart} ${title}` : title;
  }

  /**
   * Get platform-specific information for debugging
   */
  static getPlatformInfo(): { [key: string]: any } {
    return {
      platform: process.platform,
      arch: process.arch,
      node: process.version,
      term: process.env.TERM || 'unknown',
      termProgram: process.env.TERM_PROGRAM || 'unknown',
      colorTerm: process.env.COLORTERM || 'unknown',
      isWSL: this.isWSL(),
      isWindowsTerminal: !!process.env.WT_SESSION,
      isVSCode: (process.env.TERM_PROGRAM?.toLowerCase() || '').includes('vscode'),
      isTTY: process.stdout.isTTY,
      compatMode: this.isCompatMode,
      charset: this.charset === UNICODE_CHARSET ? 'unicode' : 'ascii'
    };
  }

  /**
   * Normalize path separators for cross-platform compatibility
   */
  static normalizePath(path: string): string {
    // Convert backslashes to forward slashes for consistent display
    return path.replace(/\\/g, '/');
  }

  /**
   * Get appropriate line ending for platform
   */
  static getLineEnding(): string {
    return process.platform === 'win32' ? '\r\n' : '\n';
  }
}

// Auto-detect on module load
TerminalCompat.detectAndSetCharset();
