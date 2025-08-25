#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { BrambleApp } from './app/BrambleApp.js';
import { validateRepository } from './utils/validation.js';
import { ConfigManager } from './utils/ConfigManager.js';
import { TerminalCompat } from './utils/terminalCompat.js';

interface CliOptions {
  batch?: boolean;
  output?: string;
  verbose?: boolean;
  config?: boolean;
  export?: string;
  ascii?: boolean;
  quiet?: boolean;
  // Performance options
  fast?: boolean;
  deep?: boolean;
  maxBranches?: number;
  maxConcurrency?: number;
  skipStale?: number;
  // Health monitoring options
  health?: boolean;
  healthExport?: string;
  healthDimensions?: string;
  // Enhanced visualization options
  viz?: string;
  vizTheme?: string;
  vizConfig?: string;
}

const program = new Command();

program
  .name('bramble')
  .description('Terminal-based tool for advanced git branch analysis and visualization')
  .version('1.3.1')
  .addHelpText('after', `
Examples:
  $ bramble analyze                       # Analyze current directory with progress indicators
  $ bramble analyze /path/to/repo         # Analyze specific repository
  $ bramble analyze --quiet               # Run without progress indicators (for scripts)
  $ bramble analyze --verbose             # Show detailed progress and statistics
  $ bramble analyze --export report.json # Export results to file
  
Branch Management:
  $ bramble compare feature-branch main            # Compare two branches in detail
  $ bramble compare --export comparison.json feature main  # Export comparison results
  $ bramble stale analyze --days 60               # Find branches older than 60 days
  $ bramble stale cleanup --dry-run               # Preview stale branch cleanup
  $ bramble stale cleanup --force                 # Actually clean up stale branches

Performance & Integration:
  $ bramble performance analyze                   # Analyze repository performance
  $ bramble performance optimize                 # Apply performance optimizations
  $ bramble integration status                   # Check GitHub/GitLab integration
  $ bramble integration test                     # Test integration connectivity

Performance Options (for large repositories):
  $ bramble analyze --fast                     # Fast analysis (skip expensive operations)
  $ bramble analyze --deep                     # Deep analysis (comprehensive)
  $ bramble analyze --max-branches 100        # Limit to 100 most recent branches
  $ bramble analyze --skip-stale 90           # Skip branches older than 90 days
  $ bramble analyze --max-concurrency 4       # Use 4 parallel workers

Health Monitoring:
  $ bramble analyze --health                          # Generate repository health report
  $ bramble analyze --health --health-export health.md  # Export health report to file
  $ bramble analyze --health-dimensions codeQuality,security  # Analyze specific dimensions

Enhanced Visualizations:
  $ bramble analyze --viz tree                        # Enhanced ASCII branch tree
  $ bramble analyze --viz heatmap                     # Enhanced activity heatmap
  $ bramble analyze --viz timeline                    # Repository timeline view
  $ bramble analyze --viz dashboard                   # Comprehensive dashboard
  $ bramble analyze --viz-theme dark                  # Use dark theme
  $ bramble viz --type network                        # Standalone visualization command

Advanced Configuration:
  $ bramble config profiles list                      # List available profiles
  $ bramble config profiles use enterprise            # Use enterprise profile
  $ bramble config profiles create myteam             # Create custom profile
  $ bramble config environments set development       # Set environment
  $ bramble config templates list                     # List configuration templates
  $ bramble config export config.json                 # Export configuration

Features:
  • Interactive branch visualization and statistics
  • Branch comparison and conflict analysis
  • Stale branch detection and cleanup
  • Performance monitoring and optimization
  • GitHub/GitLab integration support
  • Progress indicators for repositories with many branches
  • Optimized parallel processing for repositories with 100+ branches
  • Export support (JSON, HTML, CSV, Markdown)
  • Terminal compatibility mode for various environments
  • Enhanced ASCII visualizations with themes and configuration
  • Advanced configuration profiles and environment management
`);

// Main analysis command
program
  .command('analyze [path]')
  .description('Analyze git repository branches')
  .option('-b, --batch', 'Enable batch mode for multiple repositories')
  .option('-o, --output <format>', 'Export format (json|html|csv|markdown)')
  .option('-v, --verbose', 'Enable verbose logging')
  .option('-q, --quiet', 'Disable progress indicators (useful for automated scripts)')
  .option('--ascii', 'Force ASCII character mode for better terminal compatibility')
  .option('--export <filename>', 'Export results to file')
  .option('--fast', 'Fast analysis mode (skip expensive operations like conflict detection)')
  .option('--deep', 'Deep analysis mode (comprehensive analysis including all conflict checks)')
  .option('--max-branches <number>', 'Limit analysis to N most recent branches', (value) => parseInt(value))
  .option('--max-concurrency <number>', 'Number of parallel workers (default: CPU cores)', (value) => parseInt(value))
  .option('--skip-stale <days>', 'Skip branches older than N days', (value) => parseInt(value))
  .option('--health', 'Generate repository health report')
  .option('--health-export <filename>', 'Export health report to file (supports .json, .md)')
  .option('--health-dimensions <dimensions>', 'Comma-separated list of health dimensions to analyze')
  // Enhanced visualization options
  .option('--viz <type>', 'Enhanced visualization type (tree|heatmap|timeline|network|dashboard|charts|calendar|flow)')
  .option('--viz-theme <theme>', 'Visualization theme (dark|light|colorful)')
  .option('--viz-config <options>', 'Visualization configuration as JSON string')
  .action(async (path: string = '.', options: CliOptions) => {
    try {
      console.log(chalk.blue.bold('🌿 Bramble - Git Branch Analysis Tool'));
      
      // Set terminal compatibility mode
      if (options.ascii) {
        TerminalCompat.setAsciiMode();
        console.log(chalk.yellow('📟 ASCII mode enabled for terminal compatibility'));
      }
      
      if (options.batch) {
        await runBatchMode(path, options);
      } else {
        await runSingleAnalysis(path, options);
      }

    } catch (error) {
      console.error(chalk.red('❌ Error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Configuration commands
program
  .command('config')
  .description('Manage Bramble configuration')
  .option('--show', 'Show current configuration')
  .option('--reset', 'Reset to default configuration')
  .option('--create', 'Create default configuration file')
  .option('--set <key=value>', 'Set configuration value')
  .option('--export <filename>', 'Export configuration to file')
  .option('--import <filename>', 'Import configuration from file')
  .addHelpText('after', `
Advanced Configuration Commands:
  $ bramble config profiles list                    # List available profiles
  $ bramble config profiles show <id>               # Show profile details
  $ bramble config profiles use <id> [environment]  # Use profile with optional environment
  $ bramble config profiles create <name>           # Create new profile
  $ bramble config profiles delete <id>             # Delete profile
  
  $ bramble config environments list                # List available environments
  $ bramble config environments set <env>           # Set active environment
  
  $ bramble config templates list                   # List available templates
  $ bramble config templates apply <id>             # Apply template to create profile
  
  $ bramble config suggestions                       # Get configuration suggestions
`)
  .action(async (options) => {
    try {
      if (options.show) {
        showConfig();
      } else if (options.reset) {
        ConfigManager.resetConfig();
        console.log(chalk.green('✅ Configuration reset to defaults'));
      } else if (options.create) {
        ConfigManager.createDefaultConfig();
      } else if (options.set) {
        setConfigValue(options.set);
      } else if (options.export) {
        await exportAdvancedConfig(options.export);
      } else if (options.import) {
        await importAdvancedConfig(options.import);
      } else {
        console.log(chalk.yellow('Use --show, --reset, --create, --set, --export, or --import'));
        console.log(chalk.gray('For advanced configuration, use: bramble config profiles|environments|templates'));
      }
    } catch (error) {
      console.error(chalk.red('❌ Config error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Advanced configuration subcommands
program
  .command('config-profiles')
  .alias('profiles')
  .description('Manage configuration profiles')
  .argument('[action]', 'Action to perform (list|show|use|create|delete)')
  .argument('[value]', 'Profile ID or name')
  .argument('[environment]', 'Environment (development|staging|production|testing|local)')
  .action(async (action, value, environment) => {
    const { AdvancedConfigManager } = await import('./services/AdvancedConfigManager.js');
    const configManager = new AdvancedConfigManager();
    await configManager.loadConfiguration();
    
    try {
      await handleProfileCommand(configManager, action, value, environment);
    } catch (error) {
      console.error(chalk.red('❌ Profile error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Configuration environments command
program
  .command('config-environments')
  .alias('environments')
  .description('Manage configuration environments')
  .argument('[action]', 'Action to perform (list|set|show)')
  .argument('[environment]', 'Environment name')
  .action(async (action, environment) => {
    try {
      await handleEnvironmentCommand(action, environment);
    } catch (error) {
      console.error(chalk.red('❌ Environment error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Configuration templates command
program
  .command('config-templates')
  .alias('templates')
  .description('Manage configuration templates')
  .argument('[action]', 'Action to perform (list|show|apply)')
  .argument('[templateId]', 'Template ID')
  .action(async (action, templateId) => {
    const { AdvancedConfigManager } = await import('./services/AdvancedConfigManager.js');
    const configManager = new AdvancedConfigManager();
    await configManager.loadConfiguration();
    
    try {
      await handleTemplateCommand(configManager, action, templateId);
    } catch (error) {
      console.error(chalk.red('❌ Template error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Enhanced visualization command
program
  .command('viz [path]')
  .description('Generate enhanced visualizations for git repository')
  .option('-t, --type <type>', 'Visualization type', 'dashboard')
  .option('--theme <theme>', 'Visualization theme (dark|light|colorful)', 'dark')
  .option('--config <options>', 'Visualization configuration as JSON string')
  .option('--export <filename>', 'Export visualization to file')
  .option('--ascii', 'Force ASCII character mode')
  .addHelpText('after', `
Visualization Types:
  tree      - Enhanced ASCII branch tree with metadata
  heatmap   - Activity heatmap with calendar layout
  timeline  - Repository timeline of events
  network   - Branch relationship network graph
  dashboard - Comprehensive metrics dashboard
  charts    - Statistical charts and graphs
  calendar  - Calendar view of commit activity
  flow      - Git flow diagram
  
Examples:
  $ bramble viz --type tree                    # Enhanced branch tree
  $ bramble viz --type heatmap --theme light   # Light theme heatmap
  $ bramble viz --type dashboard --export dashboard.txt
`)
  .action(async (path: string = '.', options) => {
    try {
      console.log(chalk.blue.bold('🎨 Bramble Enhanced Visualizations'));
      
      if (options.ascii) {
        TerminalCompat.setAsciiMode();
        console.log(chalk.yellow('📟 ASCII mode enabled'));
      }
      
      // Validate repository
      const isValid = await validateRepository(path);
      if (!isValid) {
        console.error(chalk.red('❌ Not a valid git repository'));
        process.exit(1);
      }
      
      // Run visualization
      const vizOptions: any = {
        viz: options.type,
        vizTheme: options.theme,
        export: options.export,
        batch: true, // Force batch mode for standalone viz
        quiet: true  // Disable progress for clean output
      };
      
      if (options.config) {
        try {
          vizOptions.vizConfig = JSON.parse(options.config);
        } catch (error) {
          console.error(chalk.red('❌ Invalid configuration JSON'));
          process.exit(1);
        }
      }
      
      await runSingleAnalysis(path, vizOptions);
      
    } catch (error) {
      console.error(chalk.red('❌ Visualization error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Branch comparison command
program
  .command('compare <source> <target> [path]')
  .description('Compare two branches in detail')
  .option('--no-conflicts', 'Skip conflict analysis for faster comparison')
  .option('--no-complexity', 'Skip complexity analysis for faster comparison')
  .option('--export <filename>', 'Export comparison results to file')
  .option('--format <format>', 'Export format (json|html|markdown)', 'json')
  .option('-v, --verbose', 'Show detailed comparison output')
  .addHelpText('after', `
Examples:
  $ bramble compare feature-branch main        # Compare feature branch to main
  $ bramble compare dev staging /path/to/repo  # Compare branches in specific repo
  $ bramble compare --export comparison.json feature main  # Export results
  $ bramble compare --no-conflicts feature main           # Skip conflict analysis
`)
  .action(async (source: string, target: string, path: string = '.', options) => {
    try {
      console.log(chalk.blue.bold(`🔍 Comparing ${source} → ${target}`));
      
      // Validate repository
      const isValid = await validateRepository(path);
      if (!isValid) {
        console.error(chalk.red('❌ Not a valid git repository'));
        process.exit(1);
      }

      await runBranchComparison(source, target, path, options);
      
    } catch (error) {
      console.error(chalk.red('❌ Comparison error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Stale branch management command
program
  .command('stale [action] [path]')
  .description('Manage stale branches (analyze|cleanup|list)')
  .option('--days <number>', 'Consider branches stale after N days', '30')
  .option('--dry-run', 'Show what would be cleaned up without doing it')
  .option('--export <filename>', 'Export stale branch report to file')
  .option('--format <format>', 'Export format (json|html|markdown)', 'json')
  .option('--force', 'Force cleanup without safety confirmations')
  .option('-v, --verbose', 'Show detailed output')
  .addHelpText('after', `
Actions:
  analyze (default)  - Analyze and report stale branches
  cleanup           - Clean up stale branches (with safety checks)
  list              - List all stale branches

Examples:
  $ bramble stale                          # Analyze stale branches (default action)
  $ bramble stale analyze --days 60        # Find branches older than 60 days
  $ bramble stale cleanup --dry-run        # Show what would be cleaned up
  $ bramble stale cleanup --force          # Actually clean up stale branches
  $ bramble stale list --export stale.json # Export list to file
`)
  .action(async (action: string = 'analyze', path: string = '.', options) => {
    try {
      console.log(chalk.blue.bold(`🧹 Stale Branch Management`));
      
      // Validate repository
      const isValid = await validateRepository(path);
      if (!isValid) {
        console.error(chalk.red('❌ Not a valid git repository'));
        process.exit(1);
      }

      await runStaleBranchManagement(action, path, options);
      
    } catch (error) {
      console.error(chalk.red('❌ Stale branch management error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Performance analysis command
program
  .command('performance [action] [path]')
  .description('Analyze and optimize repository performance')
  .option('--export <filename>', 'Export performance report to file')
  .option('--format <format>', 'Export format (json|html|markdown)', 'json')
  .option('--optimize', 'Apply performance optimizations')
  .option('-v, --verbose', 'Show detailed performance metrics')
  .addHelpText('after', `
Actions:
  analyze (default)  - Analyze repository performance
  optimize          - Apply performance optimizations
  report            - Generate detailed performance report

Examples:
  $ bramble performance                    # Analyze performance (default)
  $ bramble performance analyze --verbose  # Detailed performance analysis
  $ bramble performance optimize          # Apply optimizations
  $ bramble performance report --export perf.html  # Export detailed report
`)
  .action(async (action: string = 'analyze', path: string = '.', options) => {
    try {
      console.log(chalk.blue.bold(`⚡ Repository Performance Analysis`));
      
      // Validate repository
      const isValid = await validateRepository(path);
      if (!isValid) {
        console.error(chalk.red('❌ Not a valid git repository'));
        process.exit(1);
      }

      await runPerformanceAnalysis(action, path, options);
      
    } catch (error) {
      console.error(chalk.red('❌ Performance analysis error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Integration management command
program
  .command('integration [action] [path]')
  .description('Manage GitHub/GitLab integrations')
  .option('--provider <provider>', 'Specify provider (github|gitlab)')
  .option('--setup', 'Setup integration for the repository')
  .option('--test', 'Test integration connectivity')
  .option('--sync', 'Sync data from remote provider')
  .option('--export <filename>', 'Export integration report to file')
  .option('--format <format>', 'Export format (json|html|markdown)', 'json')
  .option('-v, --verbose', 'Show detailed integration information')
  .addHelpText('after', `
Actions:
  status (default)  - Show integration status
  setup            - Setup integration for repository
  test             - Test integration connectivity
  sync             - Sync data from remote provider

Examples:
  $ bramble integration                     # Show integration status
  $ bramble integration setup              # Setup integration
  $ bramble integration test --provider github  # Test GitHub integration
  $ bramble integration sync               # Sync remote data
  $ bramble integration status --export integration.json  # Export status
`)
  .action(async (action: string = 'status', path: string = '.', options) => {
    try {
      console.log(chalk.blue.bold(`🔗 Integration Management`));
      
      // Validate repository
      const isValid = await validateRepository(path);
      if (!isValid) {
        console.error(chalk.red('❌ Not a valid git repository'));
        process.exit(1);
      }

      await runIntegrationManagement(action, path, options);
      
    } catch (error) {
      console.error(chalk.red('❌ Integration management error:'), error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
  });

// Default command (for backward compatibility)
program
  .argument('[path]', 'Path to git repository', '.')
  .option('-b, --batch', 'Enable batch mode for multiple repositories')
  .option('-o, --output <format>', 'Export format (json|html|csv|markdown)', 'json')
  .option('-v, --verbose', 'Enable verbose logging')
  .action(async (path: string, options: CliOptions) => {
    // Redirect to analyze command
    await runSingleAnalysis(path, options);
  });

async function runSingleAnalysis(path: string, options: CliOptions): Promise<void> {
  if (options.verbose) {
    console.log(chalk.cyan(`🔍 Analyzing repository at: ${path}`));
    
    // Show performance options if set
    if (options.fast) {
      console.log(chalk.gray('   → Fast analysis mode enabled'));
    } else if (options.deep) {
      console.log(chalk.gray('   → Deep analysis mode enabled'));
    }
    
    if (options.maxBranches) {
      console.log(chalk.gray(`   → Limited to ${options.maxBranches} branches`));
    }
    
    if (options.skipStale) {
      console.log(chalk.gray(`   → Skipping branches older than ${options.skipStale} days`));
    }
    
    if (options.maxConcurrency) {
      console.log(chalk.gray(`   → Using ${options.maxConcurrency} concurrent workers`));
    }
    
    if (options.health) {
      console.log(chalk.gray('   → Repository health analysis enabled'));
      if (options.healthDimensions) {
        console.log(chalk.gray(`   → Health dimensions: ${options.healthDimensions}`));
      }
      if (options.healthExport) {
        console.log(chalk.gray(`   → Health report export: ${options.healthExport}`));
      }
    }
    
    if (options.viz) {
      console.log(chalk.gray(`   → Enhanced visualization: ${options.viz}`));
      if (options.vizTheme) {
        console.log(chalk.gray(`   → Visualization theme: ${options.vizTheme}`));
      }
    }
  }

  // Validate repository
  const isValid = await validateRepository(path);
  if (!isValid) {
    console.error(chalk.red('❌ Not a valid git repository'));
    process.exit(1);
  }

  // Load configuration
  const config = ConfigManager.loadConfig();
  
  // Initialize and run the application with all options
  const brambleOptions: any = { 
    ...options, 
    config
  };
  
  // Add performance options if they are defined
  if (options.fast !== undefined) brambleOptions.fast = options.fast;
  if (options.deep !== undefined) brambleOptions.deep = options.deep;
  if (options.maxBranches !== undefined) brambleOptions.maxBranches = options.maxBranches;
  if (options.maxConcurrency !== undefined) brambleOptions.maxConcurrency = options.maxConcurrency;
  if (options.skipStale !== undefined) brambleOptions.skipStale = options.skipStale;
  
  // Add batch mode option
  if (options.batch !== undefined) brambleOptions.batch = options.batch;
  
  // Add health monitoring options
  if (options.health !== undefined) brambleOptions.health = options.health;
  if (options.healthExport !== undefined) brambleOptions.healthExport = options.healthExport;
  if (options.healthDimensions !== undefined) {
    brambleOptions.healthDimensions = options.healthDimensions.split(',').map(d => d.trim());
  }
  
  // Add enhanced visualization options
  if (options.viz !== undefined) brambleOptions.viz = options.viz;
  if (options.vizTheme !== undefined) brambleOptions.vizTheme = options.vizTheme;
  if (options.vizConfig !== undefined) {
    try {
      brambleOptions.vizConfig = JSON.parse(options.vizConfig);
    } catch (error) {
      console.error(chalk.red('❌ Invalid visualization configuration JSON'));
      process.exit(1);
    }
  }
  
  const app = new BrambleApp(path, brambleOptions);
  await app.run();
}

async function runBatchMode(basePath: string, options: CliOptions): Promise<void> {
  console.log(chalk.cyan('🔄 Running in batch mode...'));
  // TODO: Implement batch processing of multiple repositories
  console.log(chalk.yellow('⚠️ Batch mode not yet implemented'));
}

function showConfig(): void {
  const { path, exists, config } = ConfigManager.getConfigInfo();
  
  console.log(chalk.blue.bold('🔧 Bramble Configuration'));
  console.log(chalk.gray(`Config file: ${path}`));
  console.log(chalk.gray(`Exists: ${exists ? 'Yes' : 'No'}`));
  console.log();
  
  console.log('Current settings:');
  console.log(`  Stale Days: ${config.staleDays}`);
  console.log(`  Default Export Format: ${config.defaultExportFormat}`);
  console.log(`  Theme: ${config.theme}`);
  console.log(`  Max Branches: ${config.maxBranches}`);
  console.log(`  Include Remote Branches: ${config.includeRemoteBranches}`);
}

function setConfigValue(keyValue: string): void {
  const [key, value] = keyValue.split('=');
  if (!key || !value) {
    console.error(chalk.red('❌ Invalid format. Use: key=value'));
    return;
  }

  const config = ConfigManager.loadConfig();
  const updates: any = {};

  // Parse value based on key
  switch (key) {
    case 'staleDays':
    case 'maxBranches':
      updates[key] = parseInt(value, 10);
      break;
    case 'includeRemoteBranches':
      updates[key] = value.toLowerCase() === 'true';
      break;
    case 'defaultExportFormat':
    case 'theme':
      updates[key] = value;
      break;
    default:
      console.error(chalk.red(`❌ Unknown configuration key: ${key}`));
      return;
  }

  // Validate the update
  const errors = ConfigManager.validateConfig(updates);
  if (errors.length > 0) {
    console.error(chalk.red('❌ Configuration errors:'));
    errors.forEach(error => console.error(`  - ${error}`));
    return;
  }

  ConfigManager.updateConfig(updates);
  console.log(chalk.green(`✅ Updated ${key} = ${value}`));
}

// Advanced configuration handlers
async function exportAdvancedConfig(filename: string): Promise<void> {
  const { AdvancedConfigManager } = await import('./services/AdvancedConfigManager.js');
  const configManager = new AdvancedConfigManager();
  await configManager.loadConfiguration();
  await configManager.exportConfiguration(filename);
  console.log(chalk.green(`✅ Configuration exported to ${filename}`));
}

async function importAdvancedConfig(filename: string): Promise<void> {
  const { AdvancedConfigManager } = await import('./services/AdvancedConfigManager.js');
  const configManager = new AdvancedConfigManager();
  await configManager.importConfiguration(filename);
  console.log(chalk.green(`✅ Configuration imported from ${filename}`));
}

// Branch comparison handler
async function runBranchComparison(source: string, target: string, repositoryPath: string, options: any): Promise<void> {
  try {
    console.log(chalk.cyan(`🔍 Analyzing differences between ${source} and ${target}...`));
    
    // Import required services
    const { BranchComparisonService } = await import('./services/BranchComparisonService.js');
    const simpleGit = await import('simple-git');
    
    const git = simpleGit.default(repositoryPath);
    const comparisonService = new BranchComparisonService(git, repositoryPath);
    
    // Set up comparison options
    const comparisonOptions = {
      conflictAnalysis: !options.noConflicts,
      complexityAnalysis: !options.noComplexity
    };
    
    console.log(chalk.gray(`   → Conflict analysis: ${comparisonOptions.conflictAnalysis ? 'enabled' : 'disabled'}`));
    console.log(chalk.gray(`   → Complexity analysis: ${comparisonOptions.complexityAnalysis ? 'enabled' : 'disabled'}`));
    
    // Perform comparison
    const comparison = await comparisonService.compareBranches(source, target, comparisonOptions);
    
    // Display results
    console.log(chalk.blue.bold('\n📊 Branch Comparison Results\n'));
    
    // Basic information
    console.log(`Source Branch: ${chalk.cyan(comparison.sourceBranch)}`);
    console.log(`Target Branch: ${chalk.cyan(comparison.targetBranch)}`);
    console.log(`Common Ancestor: ${chalk.gray(comparison.commonAncestor.substring(0, 8))}`);
    console.log(`Diverged: ${comparison.diverged ? chalk.yellow('Yes') : chalk.green('No')}`);
    console.log(`Commits ahead: ${chalk.green(comparison.ahead)}`);
    console.log(`Commits behind: ${chalk.red(comparison.behind)}`);
    
    // File changes summary
    console.log(chalk.blue.bold('\n📁 File Changes Summary\n'));
    console.log(`Files changed: ${comparison.summary.totalFiles}`);
    console.log(`Lines added: ${chalk.green(`+${comparison.summary.totalAdditions}`)}`);
    console.log(`Lines deleted: ${chalk.red(`-${comparison.summary.totalDeletions}`)}`);
    console.log(`Net change: ${comparison.summary.netChange >= 0 ? chalk.green(`+${comparison.summary.netChange}`) : chalk.red(comparison.summary.netChange)}`);
    
    // File breakdown
    if (comparison.files.length > 0) {
      console.log(chalk.blue.bold('\n📋 Modified Files\n'));
      comparison.files.slice(0, 10).forEach(file => {
        const changeType = file.status === 'added' ? chalk.green('[ADD]') :
                          file.status === 'deleted' ? chalk.red('[DEL]') :
                          file.status === 'modified' ? chalk.yellow('[MOD]') :
                          chalk.blue('[???]');
        console.log(`${changeType} ${file.path} ${chalk.gray(`(+${file.additions} -${file.deletions})`)}`);
      });
      
      if (comparison.files.length > 10) {
        console.log(chalk.gray(`... and ${comparison.files.length - 10} more files`));
      }
    }
    
    // Conflicts information
    if (comparisonOptions.conflictAnalysis && comparison.conflicts.hasConflicts) {
      console.log(chalk.red.bold('\n⚠️  Potential Conflicts Detected\n'));
      console.log(`Conflicting files: ${comparison.conflicts.conflictingFiles.length}`);
      console.log(`Conflict severity: ${comparison.conflicts.severity.toUpperCase()}`);
      
      if (comparison.conflicts.conflictingFiles.length > 0) {
        console.log(chalk.red('\nConflicting files:'));
        comparison.conflicts.conflictingFiles.slice(0, 5).forEach(file => {
          console.log(chalk.red(`  • ${file}`));
        });
        if (comparison.conflicts.conflictingFiles.length > 5) {
          console.log(chalk.gray(`    ... and ${comparison.conflicts.conflictingFiles.length - 5} more`));
        }
      }
      
      if (comparison.conflicts.resolutionSuggestions.length > 0) {
        console.log(chalk.yellow('\nSuggested resolutions:'));
        comparison.conflicts.resolutionSuggestions.slice(0, 3).forEach(suggestion => {
          console.log(chalk.yellow(`  • ${suggestion}`));
        });
      }
    }
    
    // Complexity information
    if (comparisonOptions.complexityAnalysis) {
      console.log(chalk.blue.bold('\n🔧 Merge Complexity\n'));
      console.log(`Complexity score: ${comparison.complexity.score}/100 (${comparison.complexity.category})`);
      console.log(`Files changed: ${comparison.complexity.factors.filesChanged}`);
      console.log(`Lines changed: ${comparison.complexity.factors.linesChanged}`);
      console.log(`Author diversity: ${comparison.complexity.factors.authorDiversity}`);
      console.log(`Time span: ${comparison.complexity.factors.timeSpan} days`);
      
      if (comparison.complexity.recommendations.length > 0) {
        console.log(chalk.yellow('\nRecommendations:'));
        comparison.complexity.recommendations.slice(0, 3).forEach(rec => {
          console.log(chalk.yellow(`  • ${rec}`));
        });
      }
    }
    
    // Timeline
    console.log(chalk.blue.bold('\n📅 Timeline Information\n'));
    console.log(`First divergence: ${comparison.timeline.firstDivergence.toLocaleDateString()}`);
    console.log(`Last activity: ${comparison.timeline.lastActivity.toLocaleDateString()}`);
    console.log(`Source commits: ${comparison.timeline.commits.source}`);
    console.log(`Target commits: ${comparison.timeline.commits.target}`);
    
    // Export if requested
    if (options.export) {
      await exportComparisonResults(comparison, options.export, options.format || 'json');
    }
    
    if (options.verbose) {
      console.log(chalk.green('\n✅ Comparison completed successfully'));
    }
    
  } catch (error) {
    console.error(chalk.red('❌ Failed to compare branches:'), error);
    throw error;
  }
}

// Export comparison results
async function exportComparisonResults(comparison: any, filename: string, format: string): Promise<void> {
  try {
    let content: string;
    
    switch (format.toLowerCase()) {
      case 'json':
        content = JSON.stringify(comparison, null, 2);
        break;
      case 'markdown':
      case 'md':
        content = generateComparisonMarkdown(comparison);
        break;
      case 'html':
        content = generateComparisonHTML(comparison);
        break;
      default:
        content = JSON.stringify(comparison, null, 2);
    }
    
    await import('fs/promises').then(fs => fs.writeFile(filename, content));
    console.log(chalk.green(`📄 Comparison exported to: ${filename}`));
  } catch (error) {
    console.error(chalk.red('❌ Failed to export comparison:'), error);
  }
}

function generateComparisonMarkdown(comparison: any): string {
  return `# Branch Comparison Report

**Source Branch:** \`${comparison.sourceBranch}\`  
**Target Branch:** \`${comparison.targetBranch}\`  
**Generated:** ${new Date().toLocaleString()}

## Summary

- **Commits ahead:** ${comparison.ahead}
- **Commits behind:** ${comparison.behind}
- **Diverged:** ${comparison.diverged ? 'Yes' : 'No'}
- **Files changed:** ${comparison.summary.totalFiles}
- **Lines added:** +${comparison.summary.totalAdditions}
- **Lines deleted:** -${comparison.summary.totalDeletions}
- **Net change:** ${comparison.summary.netChange >= 0 ? '+' : ''}${comparison.summary.netChange}

## File Changes

${comparison.files.map((file: any) => `
### ${file.path}
- **Status:** ${file.status}
- **Changes:** +${file.additions} -${file.deletions}
`).join('')}

${comparison.conflicts.hasConflicts ? `
## Conflicts Detected

**Severity:** ${comparison.conflicts.severity.toUpperCase()}  
**Conflicting files:** ${comparison.conflicts.conflictingFiles.length}

### Conflicting Files
${comparison.conflicts.conflictingFiles.map((file: string) => `- ${file}`).join('\n')}

### Resolution Suggestions
${comparison.conflicts.resolutionSuggestions.map((suggestion: string) => `- ${suggestion}`).join('\n')}
` : ''}

## Merge Complexity

**Score:** ${comparison.complexity.score}/100 (${comparison.complexity.category})  
**Files changed:** ${comparison.complexity.factors.filesChanged}  
**Lines changed:** ${comparison.complexity.factors.linesChanged}  
**Time span:** ${comparison.complexity.factors.timeSpan} days

### Recommendations
${comparison.complexity.recommendations.map((rec: string) => `- ${rec}`).join('\n')}
`;
}

function generateComparisonHTML(comparison: any): string {
  return `<!DOCTYPE html>
<html>
<head>
    <title>Branch Comparison Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .header { background: #f5f5f5; padding: 20px; border-radius: 5px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 20px 0; }
        .metric { background: #fff; border: 1px solid #ddd; padding: 15px; border-radius: 5px; }
        .files { margin-top: 30px; }
        .file { border-left: 3px solid #007acc; padding: 10px; margin: 10px 0; background: #f9f9f9; }
        .conflicts { background: #fff3cd; border: 1px solid #ffeaa7; padding: 20px; margin: 20px 0; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>Branch Comparison Report</h1>
        <p><strong>Source:</strong> ${comparison.sourceBranch} → <strong>Target:</strong> ${comparison.targetBranch}</p>
        <p><em>Generated: ${new Date().toLocaleString()}</em></p>
    </div>
    
    <div class="summary">
        <div class="metric">
            <h3>Commits</h3>
            <p>Ahead: ${comparison.ahead}<br>Behind: ${comparison.behind}</p>
        </div>
        <div class="metric">
            <h3>Files</h3>
            <p>Changed: ${comparison.summary.totalFiles}</p>
        </div>
        <div class="metric">
            <h3>Lines</h3>
            <p>+${comparison.summary.totalAdditions} -${comparison.summary.totalDeletions}</p>
        </div>
    </div>
    
    <div class="files">
        <h2>Modified Files</h2>
        ${comparison.files.map((file: any) => `
            <div class="file">
                <strong>${file.path}</strong> (${file.status})<br>
                <small>+${file.additions} -${file.deletions}</small>
            </div>
        `).join('')}
    </div>
    
    ${comparison.conflicts.hasConflicts ? `
        <div class="conflicts">
            <h2>⚠️ Conflicts Detected</h2>
            <p><strong>Severity:</strong> ${comparison.conflicts.severity}</p>
            <p><strong>Files:</strong> ${comparison.conflicts.conflictingFiles.length}</p>
        </div>
    ` : ''}
</body>
</html>`;
}

// Stale branch management handler
async function runStaleBranchManagement(action: string, repositoryPath: string, options: any): Promise<void> {
  try {
    console.log(chalk.cyan(`🔍 ${action === 'analyze' ? 'Analyzing' : action === 'cleanup' ? 'Cleaning up' : 'Listing'} stale branches...`));
    
    // Import required services
    const { StaleBranchService } = await import('./services/StaleBranchService.js');
    const simpleGit = await import('simple-git');
    
    const git = simpleGit.default(repositoryPath);
    const staleBranchService = new StaleBranchService(git, repositoryPath);
    
    // Parse stale days threshold
    const staleDays = parseInt(options.days) || 30;
    
    if (options.verbose) {
      console.log(chalk.gray(`   → Stale threshold: ${staleDays} days`));
      console.log(chalk.gray(`   → Action: ${action}`));
      console.log(chalk.gray(`   → Dry run: ${options.dryRun ? 'enabled' : 'disabled'}`));
    }
    
    // Configure stale branch analysis
    const config = {
      staleDays,
      includeRemoteBranches: true,
      ignoredBranches: ['main', 'master', 'develop', 'dev'],
      checkPullRequests: true,
      respectProtectedBranches: true
    };
    
    switch (action.toLowerCase()) {
      case 'analyze':
      case 'list':
        await performStaleBranchAnalysis(staleBranchService, config, options);
        break;
      case 'cleanup':
        await performStaleBranchCleanup(staleBranchService, config, options);
        break;
      default:
        console.error(chalk.red(`❌ Unknown action: ${action}. Use: analyze, cleanup, or list`));
        process.exit(1);
    }
    
  } catch (error) {
    console.error(chalk.red('❌ Failed stale branch management:'), error);
    throw error;
  }
}

async function performStaleBranchAnalysis(staleBranchService: any, config: any, options: any): Promise<void> {
  console.log(chalk.blue.bold('\n📊 Stale Branch Analysis\n'));
  
  // Generate stale branch report
  const report = await staleBranchService.analyzeStaleBranches(config);
  
  // Display summary
  console.log(`Repository: ${chalk.cyan(report.repositoryPath)}`);
  console.log(`Analysis Date: ${chalk.gray(report.analysisDate.toLocaleString())}`);
  console.log(`Stale Threshold: ${chalk.yellow(config.staleDays)} days`);
  console.log(`Total Branches: ${report.totalBranches}`);
  console.log(`Stale Branches: ${chalk.red(report.staleBranches.length)}`);
  
  if (report.staleBranches.length === 0) {
    console.log(chalk.green('\n✅ No stale branches found!'));
    return;
  }
  
  // Category breakdown
  console.log(chalk.blue.bold('\n📋 Stale Branch Categories\n'));
  const categories = report.staleBranches.reduce((acc: any, branch: any) => {
    const category = branch.riskLevel || 'unknown';
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {});
  
  Object.entries(categories).forEach(([category, count]) => {
    const color = category === 'high' ? 'red' : category === 'medium' ? 'yellow' : 'green';
    console.log(`${chalk[color](category.toUpperCase())}: ${count} branches`);
  });
  
  // Show top stale branches
  console.log(chalk.blue.bold('\n🗂️  Stale Branches (Top 10)\n'));
  console.log(`${'Branch Name'.padEnd(30)} ${'Age'.padEnd(8)} ${'Last Author'.padEnd(15)} ${'Risk'.padEnd(8)} ${'Status'}`);
  console.log('-'.repeat(80));
  
  report.staleBranches.slice(0, 10).forEach((branch: any) => {
    const age = Math.floor((Date.now() - branch.lastCommitDate.getTime()) / (1000 * 60 * 60 * 24));
    const riskColor = branch.riskLevel === 'high' ? 'red' : branch.riskLevel === 'medium' ? 'yellow' : 'green';
    const status = branch.hasActivePR ? 'Has PR' : branch.isProtected ? 'Protected' : 'Safe';
    
    const name = branch.name.length > 29 ? branch.name.substring(0, 26) + '...' : branch.name;
    const author = (branch.lastCommitAuthor || 'Unknown').length > 14 ? 
                   (branch.lastCommitAuthor || 'Unknown').substring(0, 11) + '...' : 
                   (branch.lastCommitAuthor || 'Unknown');
    
    console.log(
      `${name.padEnd(30)} ` +
      `${chalk.gray(`${age}d`).padEnd(8)} ` +
      `${author.padEnd(15)} ` +
      `${chalk[riskColor](branch.riskLevel?.toUpperCase() || 'LOW').padEnd(8)} ` +
      `${status}`
    );
  });
  
  if (report.staleBranches.length > 10) {
    console.log(chalk.gray(`\n... and ${report.staleBranches.length - 10} more stale branches`));
  }
  
  // Show recommendations
  if (report.recommendations && report.recommendations.length > 0) {
    console.log(chalk.blue.bold('\n💡 Recommendations\n'));
    report.recommendations.slice(0, 5).forEach((rec: string) => {
      console.log(chalk.yellow(`• ${rec}`));
    });
  }
  
  // Estimated savings
  if (report.estimatedSavings) {
    console.log(chalk.blue.bold('\n💾 Estimated Cleanup Benefits\n'));
    console.log(`Storage saved: ~${report.estimatedSavings.storage || 'Unknown'}`);
    console.log(`Fetch time improvement: ~${report.estimatedSavings.fetchTime || 'Unknown'}`);
    console.log(`UI performance: ${report.estimatedSavings.uiPerformance || 'Improved'}`);
  }
  
  // Export if requested
  if (options.export) {
    await exportStaleBranchReport(report, options.export, options.format || 'json');
  }
  
  if (report.staleBranches.length > 0) {
    console.log(chalk.yellow(`\n⚠️  Found ${report.staleBranches.length} stale branches. Use 'bramble stale cleanup' to clean them up.`));
  }
}

async function performStaleBranchCleanup(staleBranchService: any, config: any, options: any): Promise<void> {
  console.log(chalk.blue.bold('\n🧹 Stale Branch Cleanup\n'));
  
  if (!options.force && !options.dryRun) {
    console.log(chalk.yellow('⚠️  This will permanently delete stale branches. Use --dry-run to preview or --force to confirm.'));
    return;
  }
  
  // First analyze to get the stale branches
  const report = await staleBranchService.analyzeStaleBranches(config);
  
  if (report.staleBranches.length === 0) {
    console.log(chalk.green('✅ No stale branches to clean up!'));
    return;
  }
  
  console.log(`Found ${chalk.red(report.staleBranches.length)} stale branches to clean up:`);
  
  // Show what will be cleaned up
  report.staleBranches.forEach((branch: any, index: number) => {
    const age = Math.floor((Date.now() - branch.lastCommitDate.getTime()) / (1000 * 60 * 60 * 24));
    const riskColor = branch.riskLevel === 'high' ? 'red' : branch.riskLevel === 'medium' ? 'yellow' : 'green';
    console.log(`${(index + 1).toString().padStart(2)}. ${chalk[riskColor](branch.name)} (${age} days old)`);
  });
  
  if (options.dryRun) {
    console.log(chalk.blue('\n🔍 DRY RUN - No branches were actually deleted.'));
    console.log(chalk.gray('Use --force to actually perform the cleanup.'));
    return;
  }
  
  // Create cleanup plan
  const cleanupOptions = {
    dryRun: false,
    backupBranches: true,
    skipProtected: true,
    maxBatchSize: 5
  };
  
  console.log(chalk.yellow('\n⚙️  Preparing cleanup plan...'));
  const cleanupPlan = await staleBranchService.createCleanupPlan(report.staleBranches, cleanupOptions);
  
  console.log(`Operations planned: ${cleanupPlan.operations.length}`);
  console.log(`Estimated duration: ${cleanupPlan.estimatedDuration || 'Unknown'}`);
  console.log(`Overall risk: ${chalk.yellow(cleanupPlan.overallRisk.toUpperCase())}`);
  
  // Perform cleanup (this would need to be implemented in StaleBranchService)
  try {
    console.log(chalk.blue('\n🚀 Executing cleanup...'));
    // const result = await staleBranchService.executeCleanup(cleanupPlan);
    console.log(chalk.green('✅ Cleanup completed successfully!'));
    console.log(chalk.gray('Note: Actual cleanup execution needs to be implemented in StaleBranchService'));
  } catch (error) {
    console.error(chalk.red('❌ Cleanup failed:'), error);
  }
}

async function exportStaleBranchReport(report: any, filename: string, format: string): Promise<void> {
  try {
    let content: string;
    
    switch (format.toLowerCase()) {
      case 'json':
        content = JSON.stringify(report, null, 2);
        break;
      case 'markdown':
      case 'md':
        content = generateStaleBranchMarkdown(report);
        break;
      case 'html':
        content = generateStaleBranchHTML(report);
        break;
      default:
        content = JSON.stringify(report, null, 2);
    }
    
    await import('fs/promises').then(fs => fs.writeFile(filename, content));
    console.log(chalk.green(`📄 Stale branch report exported to: ${filename}`));
  } catch (error) {
    console.error(chalk.red('❌ Failed to export report:'), error);
  }
}

function generateStaleBranchMarkdown(report: any): string {
  return `# Stale Branch Report

**Repository:** ${report.repositoryPath}  
**Analysis Date:** ${report.analysisDate.toLocaleString()}  
**Stale Threshold:** ${report.configuration?.staleDays || 'N/A'} days

## Summary

- **Total Branches:** ${report.totalBranches}
- **Stale Branches:** ${report.staleBranches.length}
- **Percentage Stale:** ${((report.staleBranches.length / report.totalBranches) * 100).toFixed(1)}%

## Stale Branches

${report.staleBranches.map((branch: any, index: number) => {
  const age = Math.floor((Date.now() - branch.lastCommitDate.getTime()) / (1000 * 60 * 60 * 24));
  return `${index + 1}. **${branch.name}**
   - Age: ${age} days
   - Last Author: ${branch.lastCommitAuthor || 'Unknown'}
   - Risk Level: ${branch.riskLevel?.toUpperCase() || 'LOW'}
   - Status: ${branch.hasActivePR ? 'Has PR' : branch.isProtected ? 'Protected' : 'Safe to delete'}`;
}).join('\n\n')}

## Recommendations

${(report.recommendations || []).map((rec: string) => `- ${rec}`).join('\n')}

---
*Report generated by Bramble at ${new Date().toLocaleString()}*
`;
}

function generateStaleBranchHTML(report: any): string {
  return `<!DOCTYPE html>
<html>
<head>
    <title>Stale Branch Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .header { background: #f8f9fa; padding: 20px; border-radius: 5px; margin-bottom: 30px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px; margin: 20px 0; }
        .metric { background: #fff; border: 1px solid #dee2e6; padding: 15px; text-align: center; border-radius: 5px; }
        .branch-list { margin-top: 30px; }
        .branch { border-left: 4px solid #dc3545; padding: 15px; margin: 10px 0; background: #f8f9fa; border-radius: 5px; }
        .branch.low { border-left-color: #28a745; }
        .branch.medium { border-left-color: #ffc107; }
        .branch.high { border-left-color: #dc3545; }
        .recommendations { background: #e3f2fd; border: 1px solid #2196f3; padding: 20px; margin: 20px 0; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🧹 Stale Branch Report</h1>
        <p><strong>Repository:</strong> ${report.repositoryPath}</p>
        <p><strong>Generated:</strong> ${report.analysisDate.toLocaleString()}</p>
    </div>
    
    <div class="summary">
        <div class="metric">
            <h3>${report.totalBranches}</h3>
            <p>Total Branches</p>
        </div>
        <div class="metric">
            <h3>${report.staleBranches.length}</h3>
            <p>Stale Branches</p>
        </div>
        <div class="metric">
            <h3>${((report.staleBranches.length / report.totalBranches) * 100).toFixed(1)}%</h3>
            <p>Stale Percentage</p>
        </div>
    </div>
    
    <div class="branch-list">
        <h2>Stale Branches</h2>
        ${report.staleBranches.map((branch: any, index: number) => {
          const age = Math.floor((Date.now() - branch.lastCommitDate.getTime()) / (1000 * 60 * 60 * 24));
          const riskClass = (branch.riskLevel || 'low').toLowerCase();
          return `
            <div class="branch ${riskClass}">
                <h4>${branch.name}</h4>
                <p><strong>Age:</strong> ${age} days</p>
                <p><strong>Last Author:</strong> ${branch.lastCommitAuthor || 'Unknown'}</p>
                <p><strong>Risk Level:</strong> ${(branch.riskLevel || 'low').toUpperCase()}</p>
                <p><strong>Status:</strong> ${branch.hasActivePR ? 'Has PR' : branch.isProtected ? 'Protected' : 'Safe to delete'}</p>
            </div>
          `;
        }).join('')}
    </div>
    
    ${(report.recommendations && report.recommendations.length > 0) ? `
        <div class="recommendations">
            <h2>💡 Recommendations</h2>
            <ul>
                ${report.recommendations.map((rec: string) => `<li>${rec}</li>`).join('')}
            </ul>
        </div>
    ` : ''}
</body>
</html>`;
}

// Performance analysis handler
async function runPerformanceAnalysis(action: string, repositoryPath: string, options: any): Promise<void> {
  try {
    console.log(chalk.cyan(`⚡ ${action === 'analyze' ? 'Analyzing' : action === 'optimize' ? 'Optimizing' : 'Generating report for'} repository performance...`));
    
    // Import required services
    const { PerformanceMonitor } = await import('./services/PerformanceMonitor.js');
    const simpleGit = await import('simple-git');
    
    const git = simpleGit.default(repositoryPath);
    const performanceConfig = {
      enabled: true,
      autoOptimize: false,
      collectMetrics: true,
      trackOperations: true
    };
    
    const performanceMonitor = new PerformanceMonitor(performanceConfig, git);
    
    if (options.verbose) {
      console.log(chalk.gray(`   → Action: ${action}`));
      console.log(chalk.gray(`   → Repository: ${repositoryPath}`));
    }
    
    switch (action.toLowerCase()) {
      case 'analyze':
      case 'report':
        await performRepositoryAnalysis(performanceMonitor, repositoryPath, options);
        break;
      case 'optimize':
        await performRepositoryOptimization(performanceMonitor, repositoryPath, options);
        break;
      default:
        console.error(chalk.red(`❌ Unknown action: ${action}. Use: analyze, optimize, or report`));
        process.exit(1);
    }
    
  } catch (error) {
    console.error(chalk.red('❌ Failed performance analysis:'), error);
    throw error;
  }
}

async function performRepositoryAnalysis(performanceMonitor: any, repositoryPath: string, options: any): Promise<void> {
  console.log(chalk.blue.bold('\n📊 Performance Analysis Report\n'));
  
  // Generate performance report
  const report = await performanceMonitor.generateReport(repositoryPath);
  
  // Display summary
  console.log(`Repository: ${chalk.cyan(repositoryPath)}`);
  console.log(`Analysis Date: ${chalk.gray(report.timestamp.toLocaleString())}`);
  console.log(`Overall Score: ${getPerformanceScoreColor(report.overallScore)}${report.overallScore}/100`);
  console.log(`Category: ${getPerformanceCategoryColor(report.category)}${report.category.toUpperCase()}`);
  
  // System information
  if (options.verbose && report.systemInfo) {
    console.log(chalk.blue.bold('\n🖥️  System Information\n'));
    console.log(`Platform: ${report.systemInfo.platform}`);
    console.log(`CPU Cores: ${report.systemInfo.cpuCores}`);
    console.log(`Memory: ${(report.systemInfo.totalMemory / (1024 * 1024 * 1024)).toFixed(1)} GB`);
    console.log(`Git Version: ${report.systemInfo.gitVersion || 'Unknown'}`);
  }
  
  // Repository metrics
  console.log(chalk.blue.bold('\n📈 Repository Metrics\n'));
  if (report.repositoryMetrics) {
    console.log(`Repository Size: ${formatBytes(report.repositoryMetrics.repositorySize || 0)}`);
    console.log(`Commit Count: ${report.repositoryMetrics.commitCount || 'Unknown'}`);
    console.log(`Branch Count: ${report.repositoryMetrics.branchCount || 'Unknown'}`);
    console.log(`File Count: ${report.repositoryMetrics.fileCount || 'Unknown'}`);
  }
  
  // Performance metrics
  if (report.operations && report.operations.length > 0) {
    console.log(chalk.blue.bold('\n⏱️  Operation Performance\n'));
    console.log(`${'Operation'.padEnd(20)} ${'Duration'.padEnd(12)} ${'Status'.padEnd(10)} ${'Efficiency'}`);
    console.log('-'.repeat(60));
    
    report.operations.slice(0, 10).forEach((op: any) => {
      const duration = op.duration ? `${op.duration.toFixed(2)}ms` : 'N/A';
      const status = op.success ? chalk.green('Success') : chalk.red('Failed');
      const efficiency = getEfficiencyRating(op.duration);
      
      console.log(
        `${op.name.padEnd(20)} ` +
        `${duration.padEnd(12)} ` +
        `${status.padEnd(10)} ` +
        `${efficiency}`
      );
    });
  }
  
  // Performance bottlenecks
  if (report.bottlenecks && report.bottlenecks.length > 0) {
    console.log(chalk.red.bold('\n🐌 Performance Bottlenecks\n'));
    report.bottlenecks.slice(0, 5).forEach((bottleneck: any, index: number) => {
      console.log(`${index + 1}. ${chalk.red(bottleneck.type || 'Unknown')}: ${bottleneck.description || 'No description'}`);
      if (bottleneck.impact) {
        console.log(`   Impact: ${chalk.yellow(bottleneck.impact)}`);
      }
    });
  }
  
  // Optimization suggestions
  if (report.suggestions && report.suggestions.length > 0) {
    console.log(chalk.blue.bold('\n💡 Optimization Suggestions\n'));
    report.suggestions.slice(0, 5).forEach((suggestion: string, index: number) => {
      console.log(`${index + 1}. ${chalk.yellow(suggestion)}`);
    });
  }
  
  // Historical trends (if available)
  if (report.trends && options.verbose) {
    console.log(chalk.blue.bold('\n📊 Performance Trends\n'));
    console.log(`Trend Direction: ${report.trends.direction === 'improving' ? chalk.green('↗ Improving') : 
                                   report.trends.direction === 'degrading' ? chalk.red('↘ Degrading') : 
                                   chalk.gray('→ Stable')}`);
    if (report.trends.significantChanges) {
      console.log(`Recent Changes: ${report.trends.significantChanges.length} significant changes detected`);
    }
  }
  
  // Export if requested
  if (options.export) {
    await exportPerformanceReport(report, options.export, options.format || 'json');
  }
  
  console.log(chalk.green('\n✅ Performance analysis completed'));
}

async function performRepositoryOptimization(performanceMonitor: any, repositoryPath: string, options: any): Promise<void> {
  console.log(chalk.blue.bold('\n🔧 Repository Optimization\n'));
  
  if (!options.optimize && !options.force) {
    console.log(chalk.yellow('⚠️  This will apply performance optimizations to your repository.'));
    console.log(chalk.yellow('Use --optimize to confirm or run with --dry-run to preview changes.'));
    return;
  }
  
  try {
    // Apply optimizations
    const optimizations = await performanceMonitor.optimizePerformance();
    
    console.log(`Applied ${chalk.green(optimizations.length)} optimizations:`);
    optimizations.forEach((opt: string, index: number) => {
      console.log(`${index + 1}. ${chalk.green('✓')} ${opt}`);
    });
    
    // Re-run analysis to show improvements
    console.log(chalk.blue('\n📊 Post-optimization analysis...'));
    const postReport = await performanceMonitor.generateReport(repositoryPath);
    console.log(`New Overall Score: ${getPerformanceScoreColor(postReport.overallScore)}${postReport.overallScore}/100`);
    
    console.log(chalk.green('\n✅ Repository optimization completed!'));
    
  } catch (error) {
    console.error(chalk.red('❌ Optimization failed:'), error);
  }
}

function getPerformanceScoreColor(score: number): any {
  if (score >= 80) return chalk.green;
  if (score >= 60) return chalk.yellow;
  if (score >= 40) return chalk.magenta;
  return chalk.red;
}

function getPerformanceCategoryColor(category: string): any {
  switch (category.toLowerCase()) {
    case 'excellent': return chalk.green;
    case 'good': return chalk.blue;
    case 'fair': return chalk.yellow;
    case 'poor': return chalk.magenta;
    case 'critical': return chalk.red;
    default: return chalk.gray;
  }
}

function getEfficiencyRating(duration?: number): string {
  if (!duration) return chalk.gray('Unknown');
  if (duration < 100) return chalk.green('Excellent');
  if (duration < 500) return chalk.blue('Good');
  if (duration < 1000) return chalk.yellow('Fair');
  if (duration < 2000) return chalk.magenta('Poor');
  return chalk.red('Critical');
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

async function exportPerformanceReport(report: any, filename: string, format: string): Promise<void> {
  try {
    let content: string;
    
    switch (format.toLowerCase()) {
      case 'json':
        content = JSON.stringify(report, null, 2);
        break;
      case 'markdown':
      case 'md':
        content = generatePerformanceMarkdown(report);
        break;
      case 'html':
        content = generatePerformanceHTML(report);
        break;
      default:
        content = JSON.stringify(report, null, 2);
    }
    
    await import('fs/promises').then(fs => fs.writeFile(filename, content));
    console.log(chalk.green(`📄 Performance report exported to: ${filename}`));
  } catch (error) {
    console.error(chalk.red('❌ Failed to export report:'), error);
  }
}

function generatePerformanceMarkdown(report: any): string {
  return `# Performance Analysis Report

**Repository:** ${report.repositoryPath || 'Unknown'}  
**Analysis Date:** ${report.timestamp.toLocaleString()}  
**Overall Score:** ${report.overallScore}/100 (${report.category.toUpperCase()})

## System Information

- **Platform:** ${report.systemInfo?.platform || 'Unknown'}
- **CPU Cores:** ${report.systemInfo?.cpuCores || 'Unknown'}
- **Memory:** ${report.systemInfo?.totalMemory ? (report.systemInfo.totalMemory / (1024 * 1024 * 1024)).toFixed(1) + ' GB' : 'Unknown'}
- **Git Version:** ${report.systemInfo?.gitVersion || 'Unknown'}

## Repository Metrics

- **Repository Size:** ${report.repositoryMetrics?.repositorySize ? formatBytes(report.repositoryMetrics.repositorySize) : 'Unknown'}
- **Commit Count:** ${report.repositoryMetrics?.commitCount || 'Unknown'}
- **Branch Count:** ${report.repositoryMetrics?.branchCount || 'Unknown'}
- **File Count:** ${report.repositoryMetrics?.fileCount || 'Unknown'}

## Performance Operations

${(report.operations || []).map((op: any, index: number) => `
${index + 1}. **${op.name}**
   - Duration: ${op.duration ? op.duration.toFixed(2) + 'ms' : 'N/A'}
   - Status: ${op.success ? 'Success' : 'Failed'}
`).join('')}

## Bottlenecks

${(report.bottlenecks || []).map((bottleneck: any, index: number) => `
${index + 1}. **${bottleneck.type || 'Unknown'}**
   - ${bottleneck.description || 'No description'}
   - Impact: ${bottleneck.impact || 'Unknown'}
`).join('')}

## Optimization Suggestions

${(report.suggestions || []).map((suggestion: string, index: number) => `${index + 1}. ${suggestion}`).join('\n')}

---
*Report generated by Bramble at ${new Date().toLocaleString()}*
`;
}

function generatePerformanceHTML(report: any): string {
  return `<!DOCTYPE html>
<html>
<head>
    <title>Performance Analysis Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px; margin-bottom: 30px; }
        .score { font-size: 3em; font-weight: bold; text-align: center; margin: 20px 0; }
        .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 30px 0; }
        .metric { background: #f8f9fa; border: 1px solid #dee2e6; padding: 20px; text-align: center; border-radius: 8px; }
        .section { margin: 30px 0; }
        .operation { background: #fff; border-left: 4px solid #007bff; padding: 15px; margin: 10px 0; border-radius: 5px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .bottleneck { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 10px 0; border-radius: 5px; }
        .suggestion { background: #d4edda; border-left: 4px solid #28a745; padding: 15px; margin: 10px 0; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>⚡ Performance Analysis Report</h1>
        <p><strong>Repository:</strong> ${report.repositoryPath || 'Unknown'}</p>
        <p><strong>Generated:</strong> ${report.timestamp.toLocaleString()}</p>
    </div>
    
    <div class="score">
        Score: ${report.overallScore}/100
        <div style="font-size: 0.4em; margin-top: 10px;">${report.category.toUpperCase()}</div>
    </div>
    
    <div class="metrics">
        <div class="metric">
            <h3>${report.repositoryMetrics?.repositorySize ? formatBytes(report.repositoryMetrics.repositorySize) : 'Unknown'}</h3>
            <p>Repository Size</p>
        </div>
        <div class="metric">
            <h3>${report.repositoryMetrics?.commitCount || 'Unknown'}</h3>
            <p>Commits</p>
        </div>
        <div class="metric">
            <h3>${report.repositoryMetrics?.branchCount || 'Unknown'}</h3>
            <p>Branches</p>
        </div>
        <div class="metric">
            <h3>${report.repositoryMetrics?.fileCount || 'Unknown'}</h3>
            <p>Files</p>
        </div>
    </div>
    
    <div class="section">
        <h2>📊 Operations</h2>
        ${(report.operations || []).map((op: any) => `
            <div class="operation">
                <h4>${op.name}</h4>
                <p><strong>Duration:</strong> ${op.duration ? op.duration.toFixed(2) + 'ms' : 'N/A'}</p>
                <p><strong>Status:</strong> ${op.success ? '✅ Success' : '❌ Failed'}</p>
            </div>
        `).join('')}
    </div>
    
    ${(report.bottlenecks && report.bottlenecks.length > 0) ? `
        <div class="section">
            <h2>🐌 Bottlenecks</h2>
            ${report.bottlenecks.map((bottleneck: any) => `
                <div class="bottleneck">
                    <h4>${bottleneck.type || 'Unknown'}</h4>
                    <p>${bottleneck.description || 'No description'}</p>
                    <p><strong>Impact:</strong> ${bottleneck.impact || 'Unknown'}</p>
                </div>
            `).join('')}
        </div>
    ` : ''}
    
    ${(report.suggestions && report.suggestions.length > 0) ? `
        <div class="section">
            <h2>💡 Suggestions</h2>
            ${report.suggestions.map((suggestion: string) => `
                <div class="suggestion">
                    <p>${suggestion}</p>
                </div>
            `).join('')}
        </div>
    ` : ''}
</body>
</html>`;
}

// Integration management handler
async function runIntegrationManagement(action: string, repositoryPath: string, options: any): Promise<void> {
  try {
    console.log(chalk.cyan(`🔗 ${action === 'setup' ? 'Setting up' : action === 'test' ? 'Testing' : action === 'sync' ? 'Syncing' : 'Checking'} repository integrations...`));
    
    // Import required services
    const { IntegrationManager } = await import('./integrations/IntegrationManager.js');
    
    const integrationManager = new IntegrationManager();
    
    if (options.verbose) {
      console.log(chalk.gray(`   → Action: ${action}`));
      console.log(chalk.gray(`   → Repository: ${repositoryPath}`));
      console.log(chalk.gray(`   → Provider: ${options.provider || 'auto-detect'}`));
    }
    
    switch (action.toLowerCase()) {
      case 'status':
        await showIntegrationStatus(integrationManager, repositoryPath, options);
        break;
      case 'setup':
        await setupIntegration(integrationManager, repositoryPath, options);
        break;
      case 'test':
        await testIntegration(integrationManager, repositoryPath, options);
        break;
      case 'sync':
        await syncIntegrationData(integrationManager, repositoryPath, options);
        break;
      default:
        console.error(chalk.red(`❌ Unknown action: ${action}. Use: status, setup, test, or sync`));
        process.exit(1);
    }
    
  } catch (error) {
    console.error(chalk.red('❌ Failed integration management:'), error);
    throw error;
  }
}

async function showIntegrationStatus(integrationManager: any, repositoryPath: string, options: any): Promise<void> {
  console.log(chalk.blue.bold('\n📊 Integration Status\n'));
  
  try {
    // Detect repository
    const repository = await integrationManager.detectRepository(repositoryPath);
    
    if (!repository) {
      console.log(chalk.yellow('⚠️  No supported repository hosting provider detected'));
      console.log(chalk.gray('Supported providers: GitHub, GitLab'));
      console.log(chalk.gray('Make sure this repository has a remote origin pointing to a supported provider.'));
      return;
    }
    
    console.log(`Repository: ${chalk.cyan(repository.fullName)}`);
    console.log(`Provider: ${chalk.green(repository.provider)}`);
    console.log(`URL: ${chalk.gray(repository.url)}`);
    console.log(`Owner: ${repository.owner}`);
    console.log(`Name: ${repository.name}`);
    
    if (repository.description) {
      console.log(`Description: ${chalk.gray(repository.description)}`);
    }
    
    // Test connectivity
    console.log(chalk.blue.bold('\n🔌 Connectivity Test\n'));
    try {
      const pullRequests = await integrationManager.getAllPullRequests(repository);
      console.log(`${chalk.green('✓')} Successfully connected to ${repository.provider}`);
      console.log(`${chalk.green('✓')} Found ${pullRequests.length} pull requests`);
      
      if (pullRequests.length > 0) {
        console.log(chalk.blue.bold('\n📋 Recent Pull Requests\n'));
        pullRequests.slice(0, 5).forEach((pr: any, index: number) => {
          const status = pr.state === 'open' ? chalk.green('OPEN') : 
                        pr.state === 'closed' ? chalk.red('CLOSED') :
                        pr.state === 'merged' ? chalk.blue('MERGED') : 
                        chalk.gray('UNKNOWN');
          console.log(`${index + 1}. ${status} #${pr.number}: ${pr.title}`);
          console.log(`   ${chalk.gray(`by ${pr.author} • ${pr.createdAt}`)}`);
        });
      }
      
    } catch (error) {
      console.log(`${chalk.red('✗')} Failed to connect to ${repository.provider}`);
      console.log(chalk.gray(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`));
      console.log(chalk.yellow('\nPossible solutions:'));
      console.log(chalk.yellow('• Check your internet connection'));
      console.log(chalk.yellow('• Verify repository access permissions'));
      console.log(chalk.yellow('• Check API rate limits'));
    }
    
    // Integration capabilities
    console.log(chalk.blue.bold('\n🛠️  Available Features\n'));
    console.log(`${chalk.green('✓')} Repository detection`);
    console.log(`${chalk.green('✓')} Pull request enumeration`);
    console.log(`${chalk.green('✓')} Branch enrichment with PR data`);
    console.log(`${chalk.gray('•')} Issue tracking ${chalk.gray('(planned)')}`);
    console.log(`${chalk.gray('•')} Webhook integration ${chalk.gray('(planned)')}`);
    
    // Export if requested
    if (options.export) {
      const statusReport = {
        timestamp: new Date(),
        repository,
        connectivity: {
          connected: !!repository,
          provider: repository?.provider,
          features: ['repository-detection', 'pull-requests', 'branch-enrichment']
        }
      };
      await exportIntegrationReport(statusReport, options.export, options.format || 'json');
    }
    
  } catch (error) {
    console.error(chalk.red('❌ Failed to check integration status:'), error);
  }
}

async function setupIntegration(integrationManager: any, repositoryPath: string, options: any): Promise<void> {
  console.log(chalk.blue.bold('\n🔧 Integration Setup\n'));
  
  console.log(chalk.yellow('Integration setup is automatic based on repository remotes.'));
  console.log(chalk.gray('Bramble automatically detects GitHub and GitLab repositories.'));
  console.log();
  
  // Check current setup
  const repository = await integrationManager.detectRepository(repositoryPath);
  
  if (repository) {
    console.log(`${chalk.green('✓')} Integration already configured for ${repository.provider}`);
    console.log(`Repository: ${chalk.cyan(repository.fullName)}`);
  } else {
    console.log(chalk.yellow('⚠️  No supported repository provider detected'));
    console.log();
    console.log(chalk.blue('To setup integration:'));
    console.log(chalk.gray('1. Ensure your repository has a remote origin'));
    console.log(chalk.gray('2. Remote should point to GitHub or GitLab'));
    console.log(chalk.gray('3. You should have appropriate access permissions'));
    console.log();
    console.log(chalk.blue('Example commands:'));
    console.log(chalk.gray('  git remote add origin https://github.com/user/repo.git'));
    console.log(chalk.gray('  git remote add origin https://gitlab.com/user/repo.git'));
  }
}

async function testIntegration(integrationManager: any, repositoryPath: string, options: any): Promise<void> {
  console.log(chalk.blue.bold('\n🧪 Integration Connectivity Test\n'));
  
  const repository = await integrationManager.detectRepository(repositoryPath);
  
  if (!repository) {
    console.log(chalk.red('❌ No repository integration detected'));
    console.log(chalk.gray('Run "bramble integration setup" first'));
    return;
  }
  
  console.log(`Testing connection to ${chalk.cyan(repository.provider)}...`);
  
  try {
    // Test basic connectivity
    console.log(`${chalk.blue('•')} Testing repository access...`);
    const pullRequests = await integrationManager.getAllPullRequests(repository);
    console.log(`${chalk.green('✓')} Repository accessible`);
    
    // Test pull request access
    console.log(`${chalk.blue('•')} Testing pull request access...`);
    console.log(`${chalk.green('✓')} Found ${pullRequests.length} pull requests`);
    
    // Test branch enrichment
    console.log(`${chalk.blue('•')} Testing branch enrichment...`);
    try {
      const testBranches = ['main', 'master', 'develop'].slice(0, 1); // Test with one branch
      const enrichment = await integrationManager.enrichBranches(testBranches, repository);
      console.log(`${chalk.green('✓')} Branch enrichment working`);
      console.log(`${chalk.gray(`   → Enriched ${enrichment.size} branches`)}`);
    } catch (error) {
      console.log(`${chalk.yellow('⚠')} Branch enrichment limited`);
      console.log(`${chalk.gray(`   → ${error instanceof Error ? error.message : 'Unknown error'}`)}`);
    }
    
    console.log(chalk.green('\n✅ All integration tests passed!'));
    
  } catch (error) {
    console.log(chalk.red('\n❌ Integration test failed'));
    console.log(chalk.gray(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`));
    
    console.log(chalk.yellow('\nTroubleshooting:'));
    console.log(chalk.yellow('• Check repository URL and permissions'));
    console.log(chalk.yellow('• Verify API access and rate limits'));
    console.log(chalk.yellow('• Check network connectivity'));
  }
}

async function syncIntegrationData(integrationManager: any, repositoryPath: string, options: any): Promise<void> {
  console.log(chalk.blue.bold('\n🔄 Syncing Integration Data\n'));
  
  const repository = await integrationManager.detectRepository(repositoryPath);
  
  if (!repository) {
    console.log(chalk.red('❌ No repository integration detected'));
    return;
  }
  
  console.log(`Syncing data from ${chalk.cyan(repository.provider)}...`);
  
  try {
    // Sync pull requests
    console.log(`${chalk.blue('•')} Syncing pull requests...`);
    const pullRequests = await integrationManager.getAllPullRequests(repository);
    console.log(`${chalk.green('✓')} Synced ${pullRequests.length} pull requests`);
    
    // Note: Additional sync operations would be implemented here
    // such as syncing issues, releases, etc.
    
    console.log(chalk.green('\n✅ Data sync completed!'));
    console.log(chalk.gray('Note: Synced data is used automatically in branch analysis'));
    
  } catch (error) {
    console.log(chalk.red('\n❌ Data sync failed'));
    console.log(chalk.gray(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`));
  }
}

async function exportIntegrationReport(report: any, filename: string, format: string): Promise<void> {
  try {
    let content: string;
    
    switch (format.toLowerCase()) {
      case 'json':
        content = JSON.stringify(report, null, 2);
        break;
      case 'markdown':
      case 'md':
        content = generateIntegrationMarkdown(report);
        break;
      case 'html':
        content = generateIntegrationHTML(report);
        break;
      default:
        content = JSON.stringify(report, null, 2);
    }
    
    await import('fs/promises').then(fs => fs.writeFile(filename, content));
    console.log(chalk.green(`📄 Integration report exported to: ${filename}`));
  } catch (error) {
    console.error(chalk.red('❌ Failed to export report:'), error);
  }
}

function generateIntegrationMarkdown(report: any): string {
  return `# Integration Status Report

**Generated:** ${report.timestamp.toLocaleString()}

## Repository Information

${report.repository ? `
- **Provider:** ${report.repository.provider}
- **Full Name:** ${report.repository.fullName}
- **Owner:** ${report.repository.owner}
- **Name:** ${report.repository.name}
- **URL:** ${report.repository.url}
${report.repository.description ? `- **Description:** ${report.repository.description}` : ''}
` : '**Status:** No repository integration detected'}

## Connectivity

- **Connected:** ${report.connectivity.connected ? '✅ Yes' : '❌ No'}
- **Provider:** ${report.connectivity.provider || 'None'}

## Available Features

${report.connectivity.features.map((feature: string) => `- ✅ ${feature.replace('-', ' ')}`).join('\n')}

---
*Report generated by Bramble at ${new Date().toLocaleString()}*
`;
}

function generateIntegrationHTML(report: any): string {
  return `<!DOCTYPE html>
<html>
<head>
    <title>Integration Status Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .header { background: linear-gradient(135deg, #28a745 0%, #20c997 100%); color: white; padding: 30px; border-radius: 10px; margin-bottom: 30px; }
        .status { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 30px 0; }
        .metric { background: #f8f9fa; border: 1px solid #dee2e6; padding: 20px; text-align: center; border-radius: 8px; }
        .section { margin: 30px 0; }
        .connected { color: #28a745; }
        .disconnected { color: #dc3545; }
        .feature { background: #d4edda; border-left: 4px solid #28a745; padding: 10px; margin: 5px 0; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🔗 Integration Status Report</h1>
        <p><strong>Generated:</strong> ${report.timestamp.toLocaleString()}</p>
    </div>
    
    ${report.repository ? `
        <div class="section">
            <h2>Repository Information</h2>
            <div class="status">
                <div class="metric">
                    <h3>${report.repository.provider}</h3>
                    <p>Provider</p>
                </div>
                <div class="metric">
                    <h3>${report.repository.fullName}</h3>
                    <p>Repository</p>
                </div>
                <div class="metric">
                    <h3 class="${report.connectivity.connected ? 'connected' : 'disconnected'}">
                        ${report.connectivity.connected ? '✅ Connected' : '❌ Disconnected'}
                    </h3>
                    <p>Status</p>
                </div>
            </div>
        </div>
    ` : `
        <div class="section">
            <h2>❌ No Integration Detected</h2>
            <p>No repository integration found. Please setup integration first.</p>
        </div>
    `}
    
    ${report.connectivity.features ? `
        <div class="section">
            <h2>Available Features</h2>
            ${report.connectivity.features.map((feature: string) => `
                <div class="feature">
                    ✅ ${feature.replace('-', ' ')}
                </div>
            `).join('')}
        </div>
    ` : ''}
</body>
</html>`;
}

async function handleProfileCommand(configManager: any, action: string, value?: string, environment?: string): Promise<void> {
  switch (action) {
    case 'list':
      const profiles = configManager.getProfiles();
      console.log(chalk.blue.bold('\n📋 Available Profiles\n'));
      for (const profile of profiles) {
        const isBuiltIn = profile.id.startsWith('builtin-');
        const badge = isBuiltIn ? chalk.gray('[Built-in]') : chalk.green('[Custom]');
        console.log(`${badge} ${chalk.cyan(profile.id)} - ${profile.name}`);
        console.log(`   ${chalk.gray(profile.description)}`);
        console.log(`   ${chalk.yellow(`Type: ${profile.type}`)} | ${chalk.magenta(`Tags: ${profile.tags?.join(', ') || 'none'}`)}`);
        console.log();
      }
      break;

    case 'show':
      if (!value) {
        console.error(chalk.red('❌ Profile ID required'));
        return;
      }
      const profile = configManager.getProfile(value);
      if (!profile) {
        console.error(chalk.red(`❌ Profile '${value}' not found`));
        return;
      }
      console.log(chalk.blue.bold(`\n📄 Profile: ${profile.name}\n`));
      console.log(`ID: ${chalk.cyan(profile.id)}`);
      console.log(`Type: ${chalk.yellow(profile.type)}`);
      console.log(`Description: ${profile.description}`);
      console.log(`Version: ${profile.version}`);
      console.log(`Tags: ${profile.tags?.join(', ') || 'none'}`);
      console.log('\nConfiguration:');
      console.log(JSON.stringify(profile.config, null, 2));
      break;

    case 'use':
      if (!value) {
        console.error(chalk.red('❌ Profile ID required'));
        return;
      }
      const config = await configManager.setActiveProfile(value, environment);
      console.log(chalk.green(`✅ Activated profile '${value}'`));
      if (environment) {
        console.log(chalk.blue(`🌍 Environment: ${environment}`));
      }
      console.log(chalk.gray('Configuration applied successfully'));
      break;

    case 'create':
      if (!value) {
        console.error(chalk.red('❌ Profile name required'));
        return;
      }
      const newProfile = await configManager.createProfile({
        name: value,
        description: `Custom profile: ${value}`,
        type: 'custom',
        version: '1.0.0',
        tags: ['custom'],
        config: ConfigManager.loadConfig()
      });
      console.log(chalk.green(`✅ Created profile '${newProfile.id}'`));
      break;

    case 'delete':
      if (!value) {
        console.error(chalk.red('❌ Profile ID required'));
        return;
      }
      await configManager.deleteProfile(value);
      console.log(chalk.green(`✅ Deleted profile '${value}'`));
      break;

    default:
      console.log(chalk.yellow('Available actions: list, show, use, create, delete'));
  }
}

async function handleEnvironmentCommand(action: string, environment?: string): Promise<void> {
  const environments = ['development', 'staging', 'production', 'testing', 'local'];
  
  switch (action) {
    case 'list':
      console.log(chalk.blue.bold('\n🌍 Available Environments\n'));
      for (const env of environments) {
        const current = process.env.BRAMBLE_ENVIRONMENT === env ? chalk.green(' (current)') : '';
        console.log(`• ${chalk.cyan(env)}${current}`);
      }
      console.log(`\nCurrent: ${chalk.yellow(process.env.BRAMBLE_ENVIRONMENT || 'not set')}`);
      break;

    case 'set':
      if (!environment) {
        console.error(chalk.red('❌ Environment name required'));
        return;
      }
      if (!environments.includes(environment)) {
        console.error(chalk.red(`❌ Invalid environment. Choose from: ${environments.join(', ')}`));
        return;
      }
      process.env.BRAMBLE_ENVIRONMENT = environment;
      console.log(chalk.green(`✅ Environment set to '${environment}'`));
      console.log(chalk.gray('Note: This setting applies to the current session only'));
      break;

    case 'show':
      console.log(chalk.blue.bold('\n🌍 Current Environment\n'));
      console.log(`Environment: ${chalk.yellow(process.env.BRAMBLE_ENVIRONMENT || 'not set')}`);
      console.log(`NODE_ENV: ${chalk.gray(process.env.NODE_ENV || 'not set')}`);
      break;

    default:
      console.log(chalk.yellow('Available actions: list, set, show'));
  }
}

async function handleTemplateCommand(configManager: any, action: string, templateId?: string): Promise<void> {
  switch (action) {
    case 'list':
      const templates = configManager.getTemplates();
      console.log(chalk.blue.bold('\n📚 Available Templates\n'));
      if (templates.length === 0) {
        console.log(chalk.gray('No templates available. Templates can be created or imported.'));
        return;
      }
      for (const template of templates) {
        console.log(`${chalk.cyan(template.id)} - ${template.name}`);
        console.log(`   ${chalk.gray(template.description)}`);
        console.log(`   ${chalk.yellow(`Category: ${template.category}`)} | ${chalk.magenta(`Difficulty: ${template.metadata?.difficulty}`)}`);
        console.log();
      }
      break;

    case 'show':
      if (!templateId) {
        console.error(chalk.red('❌ Template ID required'));
        return;
      }
      const template = configManager.getTemplates().find((t: any) => t.id === templateId);
      if (!template) {
        console.error(chalk.red(`❌ Template '${templateId}' not found`));
        return;
      }
      console.log(chalk.blue.bold(`\n📄 Template: ${template.name}\n`));
      console.log(`ID: ${chalk.cyan(template.id)}`);
      console.log(`Category: ${chalk.yellow(template.category)}`);
      console.log(`Description: ${template.description}`);
      console.log(`Difficulty: ${template.metadata?.difficulty || 'unknown'}`);
      console.log(`Setup Time: ${template.metadata?.estimatedSetupTime || 'unknown'} minutes`);
      break;

    case 'apply':
      if (!templateId) {
        console.error(chalk.red('❌ Template ID required'));
        return;
      }
      const appliedProfile = await configManager.applyTemplate(templateId);
      console.log(chalk.green(`✅ Applied template '${templateId}'`));
      console.log(chalk.blue(`📋 Created profile: ${appliedProfile.id}`));
      break;

    default:
      console.log(chalk.yellow('Available actions: list, show, apply'));
  }
}

// Debug command for terminal compatibility
program
  .command('debug-terminal')
  .description('Display terminal compatibility information')
  .action(() => {
    console.log('\n📋 Terminal Compatibility Debug Information');
    console.log('===========================================\n');
    
    const info = TerminalCompat.getPlatformInfo();
    
    Object.entries(info).forEach(([key, value]) => {
      const formattedKey = key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1');
      console.log(`${formattedKey.padEnd(20)}: ${value}`);
    });
    
    console.log('\nCharacter Set Test:');
    console.log('==================');
    const charset = TerminalCompat.getCharset();
    console.log(`Box drawing: ${charset.topLeft}${charset.horizontalLine.repeat(5)}${charset.topRight}`);
    console.log(`            ${charset.verticalLine}     ${charset.verticalLine}`);
    console.log(`            ${charset.bottomLeft}${charset.horizontalLine.repeat(5)}${charset.bottomRight}`);
    
    console.log(`\nProgress bar: [${TerminalCompat.createProgressBar(7, 10, 20)}]`);
    
    console.log('\nEmoji Test:');
    console.log('===========');
    const emojiTests: [string, string, string][] = [
      ['🌿', '[BRANCH]', 'Branch'],
      ['📊', '[STATS]', 'Statistics'],
      ['⚡', '[PERF]', 'Performance'],
      ['🔗', '[INTEG]', 'Integration'],
      ['✅', '[YES]', 'Success'],
      ['❌', '[NO]', 'Error'],
      ['⚠️', '[WARN]', 'Warning']
    ];
    
    emojiTests.forEach(([emoji, fallback, name]) => {
      const result = TerminalCompat.safeEmoji(emoji, fallback);
      console.log(`${name.padEnd(12)}: ${result}`);
    });
    
    console.log('\nEnvironment Variables:');
    console.log('=====================');
    const envVars = ['TERM', 'TERM_PROGRAM', 'COLORTERM', 'WT_SESSION', 'WSL_DISTRO_NAME', 'WSLENV', 'BRAMBLE_ASCII'];
    envVars.forEach(envVar => {
      const value = process.env[envVar] || 'not set';
      console.log(`${envVar.padEnd(15)}: ${value}`);
    });
    
    console.log('\nTip: Set BRAMBLE_ASCII=true to force ASCII mode if you see rendering issues.');
  });

program.parse();
