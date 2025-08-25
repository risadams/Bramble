import blessed from 'blessed';
import chalk from 'chalk';
import { AnalysisResult, BranchInfo } from '../types/analysis.js';
import { BranchVisualizer } from './BranchVisualizer.js';
import { TerminalCompat } from '../utils/terminalCompat.js';

export enum ViewType {
  OVERVIEW = 'overview',
  BRANCH_LIST = 'branch_list',
  BRANCH_DETAIL = 'branch_detail',
  STATISTICS = 'statistics',
  ACTIVITY = 'activity',
  VISUALIZATIONS = 'visualizations',
  COMPARISON = 'comparison',
  STALE_BRANCHES = 'stale_branches',
  PERFORMANCE = 'performance',
  INTEGRATIONS = 'integrations'
}

export interface UIView {
  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void;
  handleKeypress(key: string, data: AnalysisResult): boolean;
}

export class OverviewView implements UIView {
  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void {
    const content = this.generateOverviewContent(data);
    container.setContent(content);
  }

  handleKeypress(key: string, data: AnalysisResult): boolean {
    // No specific key handling for overview
    return false;
  }

  private generateOverviewContent(data: AnalysisResult): string {
    const title = TerminalCompat.safeTitle('📊', 'Repository Overview', '[OVERVIEW]');
    
    return `
${title}
=====================
Path: ${TerminalCompat.normalizePath(data.repository.path)}
Default Branch: ${data.repository.defaultBranch}
Total Branches: ${data.repository.totalBranches}
- Local Branches: ${data.repository.localBranches}
- Remote Branches: ${data.repository.remoteBranches}

Branch Health:
- Active Branches: ${data.repository.totalBranches - data.repository.staleBranches}
- Stale Branches: ${data.repository.staleBranches}
- Mergeable: ${data.repository.mergeableBranches}
- With Conflicts: ${data.repository.conflictedBranches}

📈 Key Statistics:
- Average Branch Age: ${data.statistics.averageAge.toFixed(1)} days
- Total Commits: ${data.statistics.totalCommits}
- Average Commits/Branch: ${data.statistics.averageCommitsPerBranch.toFixed(1)}
- Total Contributors: ${data.statistics.totalContributors}
- Most Active Branch: ${data.statistics.mostActive}
- Most Conflicted: ${data.statistics.mostConflicted}

🏆 Top Contributors:
${data.activityOverview.topContributors.slice(0, 5).map(c => 
  `- ${c.name}: ${c.commits} commits`
).join('\n')}

📋 Recent Activity (Last 7 days):
${data.activityOverview.dailyActivity.slice(-7).map(a => 
  `${a.date}: ${TerminalCompat.getCharset().blockFull.repeat(Math.min(a.count, 20))} (${a.count})`
).join('\n')}
    `;
  }
}

export class BranchListView implements UIView {
  private selectedIndex = 0;
  private sortBy: 'name' | 'activity' | 'commits' | 'conflicts' = 'activity';
  private filterStale = false;
  private scrollOffset = 0;
  private pageSize = 20; // Number of branches to show per page

  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void {
    const content = this.generateBranchListContent(data);
    container.setContent(content);
  }

  handleKeypress(key: string, data: AnalysisResult): boolean {
    const branches = this.getSortedBranches(data.branches);
    
    switch (key) {
      case 'up':
        if (this.selectedIndex > 0) {
          this.selectedIndex--;
          // Scroll up if selection goes above visible area
          if (this.selectedIndex < this.scrollOffset) {
            this.scrollOffset = this.selectedIndex;
          }
        }
        return true;
      case 'down':
        if (this.selectedIndex < branches.length - 1) {
          this.selectedIndex++;
          // Scroll down if selection goes below visible area
          if (this.selectedIndex >= this.scrollOffset + this.pageSize) {
            this.scrollOffset = this.selectedIndex - this.pageSize + 1;
          }
        }
        return true;
      case 'pageup':
        this.selectedIndex = Math.max(0, this.selectedIndex - this.pageSize);
        this.scrollOffset = Math.max(0, this.scrollOffset - this.pageSize);
        return true;
      case 'pagedown':
        this.selectedIndex = Math.min(branches.length - 1, this.selectedIndex + this.pageSize);
        this.scrollOffset = Math.min(
          Math.max(0, branches.length - this.pageSize),
          this.scrollOffset + this.pageSize
        );
        return true;
      case 'home':
        this.selectedIndex = 0;
        this.scrollOffset = 0;
        return true;
      case 'end':
        this.selectedIndex = branches.length - 1;
        this.scrollOffset = Math.max(0, branches.length - this.pageSize);
        return true;
      case 't':
        this.cycleSortOrder();
        return true;
      case 'f':
        this.filterStale = !this.filterStale;
        this.selectedIndex = 0;
        this.scrollOffset = 0;
        return true;
      default:
        return false;
    }
  }

  private getSortedBranches(branches: BranchInfo[]): BranchInfo[] {
    let filtered = this.filterStale ? branches.filter(b => b.isStale) : branches;
    
    switch (this.sortBy) {
      case 'name':
        return filtered.sort((a, b) => a.name.localeCompare(b.name));
      case 'activity':
        return filtered.sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());
      case 'commits':
        return filtered.sort((a, b) => b.commitCount - a.commitCount);
      case 'conflicts':
        return filtered.sort((a, b) => b.conflictCount - a.conflictCount);
      default:
        return filtered;
    }
  }

  private cycleSortOrder(): void {
    const orders: Array<typeof this.sortBy> = ['name', 'activity', 'commits', 'conflicts'];
    const currentIndex = orders.indexOf(this.sortBy);
    const nextIndex = (currentIndex + 1) % orders.length;
    this.sortBy = orders[nextIndex] || 'activity';
    this.selectedIndex = 0;
  }

  private generateBranchListContent(data: AnalysisResult): string {
    const branches = this.getSortedBranches(data.branches);
    const visibleBranches = branches.slice(this.scrollOffset, this.scrollOffset + this.pageSize);
    
    const header = `
📋 Branch List (Sorted by ${this.sortBy}${this.filterStale ? ', Stale Only' : ''})
${'='.repeat(110)}

Controls: ↑/↓ Navigate | t: Sort | f: Filter Stale | PgUp/PgDn: Page | Home/End

Showing ${this.scrollOffset + 1}-${Math.min(this.scrollOffset + this.pageSize, branches.length)} of ${branches.length} branches

${'Sel'.padEnd(3)} ${'Cur'.padEnd(3)} ${'Type'.padEnd(6)} ${'Status'.padEnd(6)} ${'Branch Name'.padEnd(22)} ${'Age'.padEnd(5)} ${'Commits'.padEnd(7)} ${'Last Commit'.padEnd(15)} ${'Author'.padEnd(12)} ${'Merge'}
${'---'.padEnd(3)} ${'---'.padEnd(3)} ${'------'.padEnd(6)} ${'------'.padEnd(6)} ${'-'.repeat(22)} ${'-----'.padEnd(5)} ${'-------'.padEnd(7)} ${'-'.repeat(15)} ${'-'.repeat(12)} ${'-----'}
`;

    const branchLines = visibleBranches.map((branch, displayIndex) => {
      const actualIndex = this.scrollOffset + displayIndex;
      const isSelected = actualIndex === this.selectedIndex;
      const prefix = isSelected ? '►' : ' ';
      const current = branch.current ? '*' : ' ';
      
      // Branch type indicator
      const branchType = branch.branchType === 'remote' ? 'REMOTE' : 'LOCAL ';
      
      // Create a cleaner status indicator using simple characters
      let status = '';
      if (branch.isStale) {
        status = 'STALE ';
      } else if (branch.conflictCount > 0) {
        status = 'CONFCT';
      } else {
        status = 'ACTIVE';
      }
      
      const mergeable = branch.mergeable ? '✓' : '✗';
      
      const age = Math.floor((Date.now() - branch.lastActivity.getTime()) / (1000 * 60 * 60 * 24));
      const branchName = branch.name.length > 21 ? branch.name.substring(0, 18) + '...' : branch.name;
      const ageStr = `${age}d`;
      
      // Format last commit date/time
      const lastCommitDate = branch.lastActivity;
      const now = new Date();
      const diffHours = Math.floor((now.getTime() - lastCommitDate.getTime()) / (1000 * 60 * 60));
      
      let lastCommitStr = '';
      if (diffHours < 1) {
        lastCommitStr = 'just now';
      } else if (diffHours < 24) {
        lastCommitStr = `${diffHours}h ago`;
      } else if (diffHours < 24 * 7) {
        const days = Math.floor(diffHours / 24);
        lastCommitStr = `${days}d ago`;
      } else {
        // For older commits, show the actual date
        lastCommitStr = lastCommitDate.toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric',
          year: lastCommitDate.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
        });
      }
      
      // Ensure the lastCommitStr fits in the column
      if (lastCommitStr.length > 14) {
        lastCommitStr = lastCommitStr.substring(0, 11) + '...';
      }
      
      // Format author name
      let authorStr = branch.lastCommitAuthor || 'Unknown';
      if (authorStr.length > 11) {
        authorStr = authorStr.substring(0, 8) + '...';
      }
      
      return `${prefix.padEnd(3)} ${current.padEnd(3)} ${branchType.padEnd(6)} ${status.padEnd(6)} ${branchName.padEnd(22)} ${ageStr.padEnd(5)} ${branch.commitCount.toString().padEnd(7)} ${lastCommitStr.padEnd(15)} ${authorStr.padEnd(12)} ${mergeable}`;
    });

    const legend = `

Legend:
  ► = Selected  * = Current Branch  
  Type: LOCAL = Local branch, REMOTE = Remote branch
  Status: ACTIVE = Normal branch, STALE = No recent activity, CONFCT = Has conflicts
  Merge: ✓ = Mergeable, ✗ = Has conflicts
`;

    return header + branchLines.join('\n') + legend;
  }
}

export class StatisticsView implements UIView {
  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void {
    const content = this.generateStatisticsContent(data);
    container.setContent(content);
  }

  handleKeypress(key: string, data: AnalysisResult): boolean {
    return false;
  }

  private generateStatisticsContent(data: AnalysisResult): string {
    const title = TerminalCompat.safeTitle('📊', 'Detailed Statistics', '[STATS]');
    
    return `
${title}
=====================

Repository Health:
- Total Branches: ${data.repository.totalBranches}
- Stale Branches: ${data.repository.staleBranches} (${((data.repository.staleBranches / data.repository.totalBranches) * 100).toFixed(1)}%)
- Mergeable Branches: ${data.repository.mergeableBranches} (${((data.repository.mergeableBranches / data.repository.totalBranches) * 100).toFixed(1)}%)
- Conflicted Branches: ${data.repository.conflictedBranches}

Commit Statistics:
- Total Commits: ${data.statistics.totalCommits}
- Average per Branch: ${data.statistics.averageCommitsPerBranch.toFixed(1)}
- Average Branch Age: ${data.statistics.averageAge.toFixed(1)} days
- Average Branch Size: ${data.statistics.averageBranchSize.toFixed(0)} lines

Branch Categories:
${data.activityOverview.branchTypes.map(type => 
  `- ${type.type}: ${type.count} branches`
).join('\n')}

Top 10 Contributors:
${data.activityOverview.topContributors.map((contributor, index) => 
  `${(index + 1).toString().padStart(2)}. ${contributor.name.padEnd(25)} ${contributor.commits} commits`
).join('\n')}

Active vs Stale Analysis:
- Most Active: ${data.statistics.mostActive}
- Least Active: ${data.statistics.leastActive}
- Most Conflicted: ${data.statistics.mostConflicted}
    `;
  }
}

export class ActivityView implements UIView {
  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void {
    const content = this.generateActivityContent(data);
    container.setContent(content);
  }

  handleKeypress(key: string, data: AnalysisResult): boolean {
    return false;
  }

  private generateActivityContent(data: AnalysisResult): string {
    const maxActivity = Math.max(...data.activityOverview.dailyActivity.map(a => a.count));
    const scale = Math.max(1, Math.floor(maxActivity / 20)); // Scale to max 20 chars
    
    return `
📈 Activity Heatmap (Last 30 Days)
==================================

Daily Commit Activity:
${'Date'.padEnd(12)} ${'Activity'.padEnd(25)} Count

${data.activityOverview.dailyActivity.slice(-30).map(activity => {
  const charset = TerminalCompat.getCharset();
  const bars = charset.blockFull.repeat(Math.floor(activity.count / scale));
  const dots = '.'.repeat(Math.max(0, 20 - bars.length));
  return `${activity.date} ${bars}${dots} ${activity.count}`;
}).join('\n')}

Scale: Each ${TerminalCompat.getCharset().blockFull} represents ${scale} commit(s)

Weekly Summary:
${this.generateWeeklySummary(data.activityOverview.dailyActivity)}

Contribution Pattern:
${data.activityOverview.topContributors.slice(0, 8).map(contributor => {
  const percentage = ((contributor.commits / data.statistics.totalCommits) * 100).toFixed(1);
  const maxContributorCommits = data.activityOverview.topContributors[0]?.commits || 1;
  const barLength = Math.floor((contributor.commits / maxContributorCommits) * 15);
  const charset = TerminalCompat.getCharset();
  const bar = charset.blockFull.repeat(barLength) + charset.blockEmpty.repeat(15 - barLength);
  return `${contributor.name.padEnd(20)} ${bar} ${percentage}%`;
}).join('\n')}
    `;
  }

  private generateWeeklySummary(dailyActivity: Array<{ date: string; count: number }>): string {
    const weeks = [];
    const sortedActivity = [...dailyActivity].sort((a, b) => a.date.localeCompare(b.date));
    
    for (let i = 0; i < sortedActivity.length; i += 7) {
      const weekData = sortedActivity.slice(i, i + 7);
      const weekTotal = weekData.reduce((sum, day) => sum + day.count, 0);
      const weekStart = weekData[0]?.date || '';
      const weekEnd = weekData[weekData.length - 1]?.date || '';
      
      if (weekTotal > 0) {
        weeks.push(`${weekStart} to ${weekEnd}: ${weekTotal} commits`);
      }
    }
    
    return weeks.slice(-4).join('\n'); // Show last 4 weeks
  }
}

export class VisualizationsView implements UIView {
  private currentVisualization: 'tree' | 'heatmap' | 'relationships' | 'dashboard' = 'tree';

  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void {
    const content = this.generateVisualizationContent(data);
    container.setContent(content);
  }

  handleKeypress(key: string, data: AnalysisResult): boolean {
    switch (key) {
      case 't':
        this.currentVisualization = 'tree';
        return true;
      case 'h':
        this.currentVisualization = 'heatmap';
        return true;
      case 'r':
        this.currentVisualization = 'relationships';
        return true;
      case 'd':
        this.currentVisualization = 'dashboard';
        return true;
      default:
        return false;
    }
  }

  private generateVisualizationContent(data: AnalysisResult): string {
    let header = `
🎨 Visualizations (${this.currentVisualization.toUpperCase()})
${'='.repeat(50)}

Controls: t: Tree | h: Heatmap | r: Relationships | d: Dashboard

`;

    switch (this.currentVisualization) {
      case 'tree':
        return header + BranchVisualizer.generateBranchTree(data.branches, data.repository.defaultBranch);
      case 'heatmap':
        return header + BranchVisualizer.generateActivityHeatmap(data.branches, 30);
      case 'relationships':
        return header + BranchVisualizer.generateRelationshipGraph(data.branches, data.repository.defaultBranch);
      case 'dashboard':
        return header + BranchVisualizer.generateStatsDashboard(data);
      default:
        return header + 'Unknown visualization type';
    }
  }
}

export class BranchComparisonView implements UIView {
  private sourceBranch = 'main';
  private targetBranch = '';
  private comparisonResult: any = null;

  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void {
    const content = this.generateComparisonContent(data);
    container.setContent(content);
  }

  handleKeypress(key: string, data: AnalysisResult): boolean {
    switch (key) {
      case 's':
        // TODO: Implement source branch selection
        return true;
      case 't':
        // TODO: Implement target branch selection
        return true;
      case 'c':
        // TODO: Implement comparison execution
        return true;
      default:
        return false;
    }
  }

  private generateComparisonContent(data: AnalysisResult): string {
    return `
🔍 Branch Comparison
==================

Controls: s: Select Source | t: Select Target | c: Compare | Enter: View Details

Source Branch: ${this.sourceBranch || 'Not selected'}
Target Branch: ${this.targetBranch || 'Not selected'}

Available Branches:
${data.branches.slice(0, 10).map((branch, index) => 
  `${(index + 1).toString().padStart(2)}. ${branch.name}`
).join('\n')}

${this.comparisonResult ? `
Comparison Results:
==================
Files changed: ${this.comparisonResult.summary?.totalFiles || 0}
Lines added: +${this.comparisonResult.summary?.totalAdditions || 0}
Lines deleted: -${this.comparisonResult.summary?.totalDeletions || 0}
Conflicts: ${this.comparisonResult.conflicts?.hasConflicts ? 'Yes' : 'No'}

` : 'Select source and target branches, then press "c" to compare'}

Note: Full comparison functionality requires CLI command:
$ bramble compare <source> <target>
    `;
  }
}

export class StaleBranchView implements UIView {
  private staleDays = 30;
  private sortBy: 'age' | 'name' | 'risk' = 'age';
  private staleBranches: any[] = [];

  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void {
    const content = this.generateStaleBranchContent(data);
    container.setContent(content);
  }

  handleKeypress(key: string, data: AnalysisResult): boolean {
    switch (key) {
      case 't':
        this.cycleSortOrder();
        return true;
      case 'd':
        // TODO: Implement days threshold selection
        return true;
      case 'a':
        // TODO: Implement analysis
        return true;
      default:
        return false;
    }
  }

  private cycleSortOrder(): void {
    const orders: Array<typeof this.sortBy> = ['age', 'name', 'risk'];
    const currentIndex = orders.indexOf(this.sortBy);
    const nextIndex = (currentIndex + 1) % orders.length;
    this.sortBy = orders[nextIndex] || 'age';
  }

  private generateStaleBranchContent(data: AnalysisResult): string {
    // Simple stale branch detection based on last activity
    const staleCutoff = new Date(Date.now() - (this.staleDays * 24 * 60 * 60 * 1000));
    const staleBranches = data.branches.filter(branch => 
      branch.lastActivity < staleCutoff && 
      !['main', 'master', 'develop', 'dev'].includes(branch.name)
    );

    return `
🧹 Stale Branch Management
=========================

Controls: t: Sort (${this.sortBy}) | d: Set Days | a: Analyze | Enter: View Details

Stale Threshold: ${this.staleDays} days
Total Branches: ${data.branches.length}
Stale Branches: ${staleBranches.length}

${staleBranches.length > 0 ? `
Stale Branches:
===============
${'Branch Name'.padEnd(25)} ${'Age (days)'.padEnd(12)} ${'Last Author'.padEnd(15)} ${'Risk'}
${'-'.repeat(70)}
${staleBranches.slice(0, 15).map(branch => {
  const age = Math.floor((Date.now() - branch.lastActivity.getTime()) / (1000 * 60 * 60 * 24));
  const author = (branch.lastCommitAuthor || 'Unknown').length > 14 ? 
                 (branch.lastCommitAuthor || 'Unknown').substring(0, 11) + '...' : 
                 (branch.lastCommitAuthor || 'Unknown');
  const name = branch.name.length > 24 ? branch.name.substring(0, 21) + '...' : branch.name;
  const risk = age > 90 ? 'HIGH' : age > 60 ? 'MED' : 'LOW';
  
  return `${name.padEnd(25)} ${age.toString().padEnd(12)} ${author.padEnd(15)} ${risk}`;
}).join('\n')}

${staleBranches.length > 15 ? `\n... and ${staleBranches.length - 15} more stale branches` : ''}
` : 'No stale branches found! 🎉'}

Note: Use CLI for full stale branch management:
$ bramble stale analyze --days ${this.staleDays}
$ bramble stale cleanup --dry-run
    `;
  }
}

export class PerformanceView implements UIView {
  private currentMetric: 'overview' | 'operations' | 'bottlenecks' | 'suggestions' = 'overview';

  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void {
    const content = this.generatePerformanceContent(data);
    container.setContent(content);
  }

  handleKeypress(key: string, data: AnalysisResult): boolean {
    switch (key) {
      case 'o':
        this.currentMetric = 'overview';
        return true;
      case 'p':
        this.currentMetric = 'operations';
        return true;
      case 'b':
        this.currentMetric = 'bottlenecks';
        return true;
      case 's':
        this.currentMetric = 'suggestions';
        return true;
      default:
        return false;
    }
  }

  private generatePerformanceContent(data: AnalysisResult): string {
    // Basic performance metrics based on available data
    const totalBranches = data.branches.length;
    const totalCommits = data.statistics.totalCommits;
    const avgCommitsPerBranch = data.statistics.averageCommitsPerBranch;
    
    // Estimate performance score based on repository characteristics
    let score = 100;
    if (totalBranches > 100) score -= 20;
    if (totalBranches > 200) score -= 20;
    if (avgCommitsPerBranch > 50) score -= 10;
    if (data.repository.staleBranches > totalBranches * 0.3) score -= 15;
    
    const category = score >= 80 ? 'Excellent' : score >= 60 ? 'Good' : score >= 40 ? 'Fair' : 'Poor';

    const title = TerminalCompat.safeTitle('⚡', `Performance Analysis (${this.currentMetric.toUpperCase()})`, '[PERF]');

    return `
${title}
===========================

Controls: o: Overview | p: Operations | b: Bottlenecks | s: Suggestions

${this.currentMetric === 'overview' ? `
Performance Score: ${score}/100 (${category})

Repository Metrics:
- Total Branches: ${totalBranches}
- Total Commits: ${totalCommits}
- Avg Commits/Branch: ${avgCommitsPerBranch.toFixed(1)}
- Stale Branches: ${data.repository.staleBranches}

System Impact:
- Memory Usage: ${totalBranches < 100 ? 'Low' : totalBranches < 200 ? 'Medium' : 'High'}
- Fetch Performance: ${data.repository.staleBranches < totalBranches * 0.2 ? 'Good' : 'Could be improved'}
- UI Responsiveness: ${totalBranches < 50 ? 'Excellent' : totalBranches < 150 ? 'Good' : 'Slow'}
` : ''}

${this.currentMetric === 'operations' ? `
Repository Operations:
- Branch enumeration: ${totalBranches < 100 ? 'Fast' : 'Slow'}
- Commit analysis: ${avgCommitsPerBranch < 30 ? 'Fast' : 'Slow'}
- Conflict detection: ${data.repository.conflictedBranches < 5 ? 'Minimal' : 'Heavy'}
- Remote sync: ${data.repository.remoteBranches < 50 ? 'Fast' : 'Slow'}

Estimated Timings:
- Full analysis: ${Math.max(5, Math.floor(totalBranches / 10))} seconds
- Quick scan: ${Math.max(1, Math.floor(totalBranches / 50))} seconds
- Export operations: ${Math.max(2, Math.floor(totalBranches / 20))} seconds
` : ''}

${this.currentMetric === 'bottlenecks' ? `
Performance Bottlenecks:
${totalBranches > 200 ? '• Too many branches (impacts UI performance)' : ''}
${data.repository.staleBranches > totalBranches * 0.3 ? '• High number of stale branches (impacts fetch time)' : ''}
${avgCommitsPerBranch > 100 ? '• Large branches (heavy commit analysis)' : ''}
${data.repository.conflictedBranches > 10 ? '• Many conflicted branches (expensive conflict checks)' : ''}

${totalBranches <= 50 && data.repository.staleBranches < 10 ? 'No significant bottlenecks detected! 🎉' : ''}
` : ''}

${this.currentMetric === 'suggestions' ? `
Optimization Suggestions:
${data.repository.staleBranches > 5 ? '• Clean up stale branches to improve fetch performance' : ''}
${totalBranches > 100 ? '• Consider using --max-branches to limit analysis scope' : ''}
${avgCommitsPerBranch > 50 ? '• Use --fast mode for quicker analysis' : ''}
${data.repository.conflictedBranches > 5 ? '• Resolve branch conflicts to improve analysis speed' : ''}

Git Configuration:
• Enable git config core.preloadindex true
• Set git config gc.auto 1000 for automatic cleanup
• Use git config pack.threads 0 for parallel packing

${score > 80 ? 'Repository is well optimized! 🚀' : ''}
` : ''}

Note: Run detailed performance analysis with:
$ bramble performance analyze --verbose
$ bramble performance optimize
    `;
  }
}

export class IntegrationsView implements UIView {
  private currentSection: 'status' | 'features' | 'setup' = 'status';

  render(container: blessed.Widgets.BoxElement, data: AnalysisResult): void {
    const content = this.generateIntegrationsContent(data);
    container.setContent(content);
  }

  handleKeypress(key: string, data: AnalysisResult): boolean {
    switch (key) {
      case 's':
        this.currentSection = 'status';
        return true;
      case 'f':
        this.currentSection = 'features';
        return true;
      case 'u':
        this.currentSection = 'setup';
        return true;
      default:
        return false;
    }
  }

  private generateIntegrationsContent(data: AnalysisResult): string {
    // Try to detect hosting provider from repository path
    const repoPath = TerminalCompat.normalizePath(data.repository.path);
    const isGitHub = repoPath.includes('github.com') || repoPath.includes('GitHub');
    const isGitLab = repoPath.includes('gitlab.com') || repoPath.includes('GitLab');
    const hasIntegration = isGitHub || isGitLab;

    const title = TerminalCompat.safeTitle('🔗', `Integration Management (${this.currentSection.toUpperCase()})`, '[INTEG]');

    return `
${title}
==========================

Controls: s: Status | f: Features | u: Setup

${this.currentSection === 'status' ? `
Integration Status:
${hasIntegration ? `
${TerminalCompat.safeEmoji('✅', '[OK]')} Repository integration detected
Provider: ${isGitHub ? 'GitHub' : isGitLab ? 'GitLab' : 'Unknown'}
Repository: ${repoPath}

Connectivity: Unknown (test via CLI)
Features: Auto-detected based on provider
API Access: Requires testing
` : `
${TerminalCompat.safeEmoji('⚠️', '[WARN]')} No integration detected
Repository: ${repoPath}
Provider: Local/Unknown

The repository doesn't appear to be hosted on
a supported platform (GitHub, GitLab).
`}
` : ''}

${this.currentSection === 'features' ? `
Available Integration Features:

Repository Detection:
${hasIntegration ? TerminalCompat.safeEmoji('✅', '[YES]') : TerminalCompat.safeEmoji('❌', '[NO]')} Automatic provider detection
${hasIntegration ? TerminalCompat.safeEmoji('✅', '[YES]') : TerminalCompat.safeEmoji('❌', '[NO]')} Repository metadata extraction

Pull Request Integration:
${hasIntegration ? TerminalCompat.safeEmoji('✅', '[YES]') : TerminalCompat.safeEmoji('❌', '[NO]')} PR enumeration and analysis
${hasIntegration ? TerminalCompat.safeEmoji('✅', '[YES]') : TerminalCompat.safeEmoji('❌', '[NO]')} Branch-to-PR mapping
${hasIntegration ? TerminalCompat.safeEmoji('✅', '[YES]') : TerminalCompat.safeEmoji('❌', '[NO]')} PR status tracking

Planned Features:
⚪ Issue tracking integration
⚪ CI/CD pipeline status
⚪ Release management
⚪ Webhook notifications
⚪ Team collaboration metrics

${hasIntegration ? 'All features available for your repository type!' : 'Host on GitHub/GitLab to unlock features.'}
` : ''}

${this.currentSection === 'setup' ? `
Integration Setup:

Current Status: ${hasIntegration ? 'Configured' : 'Not configured'}

${hasIntegration ? `
Your repository is already configured for integration!

To test connectivity:
1. Ensure you have appropriate API access
2. Check your internet connection
3. Verify repository permissions
` : `
To enable integration:
1. Host repository on GitHub or GitLab
2. Set up remote origin pointing to hosted repo
3. Ensure you have repository access permissions

Example setup:
git remote add origin https://github.com/user/repo.git
git push -u origin main
`}

Troubleshooting:
• Check repository remotes: git remote -v
• Verify API rate limits
• Ensure proper authentication
• Test network connectivity
` : ''}

Note: Use CLI for full integration management:
$ bramble integration status
$ bramble integration test
$ bramble integration setup
    `;
  }
}
