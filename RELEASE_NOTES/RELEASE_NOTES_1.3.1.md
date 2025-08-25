# Release Notes - Bramble v1.3.1

**Release Date:** August 25, 2025  
**Type:** Patch Release - Cross-Platform Compatibility

## 🚀 What's New

### 🖥️ Universal Terminal Compatibility
Bramble now works seamlessly across all major platforms and terminal environments:

- **Windows**: Full support for PowerShell, Command Prompt, and Windows Terminal
- **WSL**: Automatic detection with optimal Unicode rendering
- **macOS**: Enhanced emoji and Unicode support across all terminals
- **Linux**: Complete compatibility with modern terminal emulators

### 🔧 Terminal Debug Tools
New diagnostic command to help troubleshoot rendering issues:

```bash
bramble debug-terminal
```

**Features:**
- Platform and terminal capability detection
- Character set rendering tests
- Emoji compatibility verification
- Environment variable diagnostics
- Troubleshooting recommendations

### 🎨 Improved Visual Experience
- Fixed TUI rendering errors that caused garbled text
- Consistent emoji and Unicode character display
- Smart fallbacks for incompatible terminals
- Normalized path display across operating systems

## 🐛 Bug Fixes

### TUI Display Issues Resolved
- ✅ Fixed "IntegoationeManagement (STATUSW)" rendering error
- ✅ Fixed "IPerfoamanceMAnalysis (OVERVIEW)" display issue
- ✅ Resolved character overlap in Performance and Integration views
- ✅ Improved text rendering in Windows PowerShell

### Cross-Platform Path Handling
- ✅ Consistent path display formatting
- ✅ Windows backslash normalization
- ✅ Cross-platform compatibility improvements

## 🛠️ Technical Improvements

### Enhanced Terminal Detection
- Smart detection of WSL environments
- Windows Terminal identification via `WT_SESSION`
- Modern terminal support (iTerm, Hyper, Warp, Alacritty, Kitty)
- VS Code integrated terminal optimization

### Compatibility Features
- Manual ASCII mode via `BRAMBLE_ASCII=true`
- Graceful degradation for legacy terminals
- Platform-specific rendering optimizations
- Comprehensive fallback mechanisms

## 📋 Platform Support Matrix

| Platform | Terminal | Unicode | Emoji | Status |
|----------|----------|---------|-------|--------|
| Windows | PowerShell | ✅ | ✅ | Optimal |
| Windows | Windows Terminal | ✅ | ✅ | Excellent |
| Windows | Command Prompt | ❌ | ❌ | ASCII Fallback |
| WSL | Any Modern | ✅ | ✅ | Excellent |
| macOS | Any Terminal | ✅ | ✅ | Excellent |
| Linux | Modern Terminals | ✅ | ✅ | Optimal |
| VS Code | Integrated | ✅ | ✅ | Optimized |

## 🔧 Usage Tips

### Force ASCII Mode
If you experience rendering issues:
```bash
# Windows
set BRAMBLE_ASCII=true

# Unix/macOS/WSL
export BRAMBLE_ASCII=true
```

### Check Compatibility
Test your terminal's capabilities:
```bash
bramble debug-terminal
```

### Optimal Experience
For the best visual experience, use:
- **Windows**: Windows Terminal or VS Code
- **macOS**: Any modern terminal (Terminal.app, iTerm2, etc.)
- **Linux**: Modern terminals with Unicode support

## 📦 Installation

```bash
npm install -g @risadams/bramble
```

## 🔗 Resources

- **Documentation**: [README.md](../README.md)
- **Issues**: [GitHub Issues](https://github.com/risadams/bramble/issues)
- **Changelog**: [CHANGELOG.md](../CHANGELOG.md)

---

*This release ensures Bramble provides a consistent, high-quality experience across all platforms and terminal environments.*
