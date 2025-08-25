import { BranchComparisonService } from '../src/services/BranchComparisonService.js';
import { SimpleGit } from 'simple-git';
import { ComparisonOptions } from '../src/types/comparison.js';

// Mock simple-git
const mockGit = {
  raw: jest.fn(),
  branch: jest.fn(),
  checkoutBranch: jest.fn(),
  reset: jest.fn(),
  checkout: jest.fn(),
  deleteLocalBranch: jest.fn(),
  status: jest.fn(),
  show: jest.fn()
} as unknown as jest.Mocked<SimpleGit>;

describe('BranchComparisonService', () => {
  let service: BranchComparisonService;
  const mockRepoPath = '/test/repo';

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset all mock implementations to ensure clean state
    mockGit.raw.mockReset();
    mockGit.show.mockReset();
    mockGit.branch.mockReset();
    mockGit.checkoutBranch.mockReset();
    mockGit.reset.mockReset();
    mockGit.checkout.mockReset();
    mockGit.deleteLocalBranch.mockReset();
    mockGit.status.mockReset();
    
    service = new BranchComparisonService(mockGit, mockRepoPath);
  });

  describe('compareBranches', () => {
    it('should compare two branches successfully', async () => {
      // Reset all mocks first
      jest.clearAllMocks();
      
      // Mock branch operations first
      mockGit.branch.mockResolvedValue({ current: 'main' } as any);
      
      // Very simple mock sequence for basic comparison test:
      // Only basic operations, no complexity analysis to avoid consuming many mocks
      
      const mockRawCalls = [
        '1\t2', // rev-list for ahead/behind
        'abc123', // merge-base for common ancestor
        'M\tfile1.js\nA\tfile2.js', // diff --name-status (2 files)
        '', // diff content for file1.js (no detailed changes)
        '', // numstat binary check for file1.js
        '', // diff content for file2.js (no detailed changes)
        '', // numstat binary check for file2.js
        // Timeline operations (always called)
        '2023-01-01 10:00:00 +0000\nabc123\nfeature commit 1', // source timeline
        '2023-01-02 10:00:00 +0000\ndef456\nmain commit 1', // target timeline
      ];

      // Set up all mocks in sequence
      mockRawCalls.forEach(returnValue => {
        mockGit.raw.mockResolvedValueOnce(returnValue);
      });

      const result = await service.compareBranches('feature', 'main', {
        conflictAnalysis: false, // Disable to avoid extra mock consumption
        complexityAnalysis: false // Disable to avoid extra mock consumption
      });

      expect(result).toMatchObject({
        sourceBranch: 'feature',
        targetBranch: 'main',
        commonAncestor: 'abc123',
        ahead: 2,
        behind: 1,
        diverged: true,
        files: expect.arrayContaining([
          expect.objectContaining({
            path: 'file1.js',
            status: 'modified'
          }),
          expect.objectContaining({
            path: 'file2.js',
            status: 'added'
          })
        ])
      });

      expect(result.summary.totalFiles).toBe(2);
    });

    it('should calculate merge complexity correctly', async () => {
      // Reset all mocks first
      jest.clearAllMocks();
      
      // Mock branch operations first
      mockGit.branch.mockResolvedValue({ current: 'main' } as any);
      
      // Mock all git operations for this test in the exact order they'll be called:
      // 1. getAheadBehind: rev-list call
      // 2. getCommonAncestor: merge-base call  
      // 3. getFileDiffs: name-status + diff + binary check for each file
      // 4. calculateMergeComplexity: show calls for timestamps, log for authors
      // 5. getTimeline: log calls for timeline
      
      const mockRawCalls = [
        '5\t3', // rev-list for ahead/behind
        'abc123', // merge-base for common ancestor
        'M\tfile1.js\nM\tfile2.js\nM\tfile3.js\nM\tfile4.js\nM\tfile5.js', // diff --name-status (5 files)
        // For each of 5 files: diff content + binary check
        '@@ -1,10 +1,15 @@\n context line\n-removed line 0\n-removed line 1\n+added line 0\n+added line 1\n+added line 2\n context line 2', '', // file1.js
        '@@ -1,10 +1,15 @@\n context line\n-removed line 1\n-removed line 2\n+added line 1\n+added line 2\n+added line 3\n context line 2', '', // file2.js  
        '@@ -1,10 +1,15 @@\n context line\n-removed line 2\n-removed line 3\n+added line 2\n+added line 3\n+added line 4\n context line 2', '', // file3.js
        '@@ -1,10 +1,15 @@\n context line\n-removed line 3\n-removed line 4\n+added line 3\n+added line 4\n+added line 5\n context line 2', '', // file4.js
        '@@ -1,10 +1,15 @@\n context line\n-removed line 4\n-removed line 5\n+added line 4\n+added line 5\n+added line 6\n context line 2', '', // file5.js
        // Complexity analysis operations
        '1641027600', // show source timestamp
        '1641027600', // show target timestamp  
        'author1\nauthor2\nauthor3\nauthor4', // log authors
        // Timeline operations
        '2023-01-01 10:00:00 +0000\nabc123\nfeature commit 1', // source timeline
        '2023-01-02 10:00:00 +0000\ndef456\nmain commit 1', // target timeline
      ];

      // Set up all mocks in sequence
      mockRawCalls.forEach(returnValue => {
        mockGit.raw.mockResolvedValueOnce(returnValue);
      });

      const result = await service.compareBranches('feature', 'main', {
        conflictAnalysis: false,
        complexityAnalysis: true
      });

      expect(result.complexity.score).toBeGreaterThan(0);
      expect(result.complexity.factors.filesChanged).toBeGreaterThan(0);
      expect(result.complexity.category).toBeDefined();
    });

    it('should handle binary files', async () => {
      // Reset all mocks first
      jest.clearAllMocks();
      
      // Set up consistent mocks for basic git operations
      mockGit.branch.mockResolvedValue({ current: 'main' } as any);
      
      // Complete mock sequence for binary files test:
      // 1. getAheadBehind: rev-list call
      // 2. getCommonAncestor: merge-base call  
      // 3. getFileDiffs: name-status + diff + binary check for the file
      // 4. getTimeline: merge-base + show calls + rev-list calls
      
      const mockRawCalls = [
        '1\t0', // rev-list for ahead/behind
        'abc123', // merge-base for common ancestor
        'M\tbinary.png', // diff --name-status
        'Binary files differ', // diff content for binary.png  
        '-\t-\tbinary.png', // numstat binary check - this makes isBinary true
        'abc123', // merge-base for timeline (called again)
        '5', // rev-list --count for source commits
        '3', // rev-list --count for target commits
      ];

      const mockShowCalls = [
        '2023-01-01 10:00:00 +0000', // ancestor date
        '2023-01-02 10:00:00 +0000', // source date
        '2023-01-03 10:00:00 +0000', // target date
      ];

      // Set up all mocks in sequence
      mockRawCalls.forEach(returnValue => {
        mockGit.raw.mockResolvedValueOnce(returnValue);
      });

      mockShowCalls.forEach(returnValue => {
        mockGit.show.mockResolvedValueOnce(returnValue);
      });

      const result = await service.compareBranches('feature', 'main', {
        conflictAnalysis: false,
        complexityAnalysis: false
      });

      const binaryFile = result.files.find(file => file.path === 'binary.png');
      expect(binaryFile?.isBinary).toBe(true);
    });
  });

  describe('diff parsing', () => {
    it('should parse diff hunks correctly', async () => {
      // Reset all mocks first
      jest.clearAllMocks();
      
      // Set up consistent mocks for basic git operations
      mockGit.branch.mockResolvedValue({ current: 'main' } as any);
      
      const diffOutput = `@@ -1,3 +1,4 @@ function test
 line1
-old line
+new line
+added line
 line3`;

      // Complete mock sequence for diff parsing test:
      // 1. getAheadBehind: rev-list call
      // 2. getCommonAncestor: merge-base call
      // 3. getFileDiffs: name-status + diff + binary check for the file
      // 4. getTimeline: log calls for timeline
      
      const mockRawCalls = [
        '1\t0', // rev-list for ahead/behind
        'abc123', // merge-base for common ancestor
        'M\ttest.js', // diff --name-status
        diffOutput, // diff content for test.js with hunks
        '', // numstat binary check (empty = not binary)
        'abc123', // merge-base for timeline (called again)
        '5', // rev-list --count for source commits
        '3', // rev-list --count for target commits
      ];

      const mockShowCalls = [
        '2023-01-01 10:00:00 +0000', // ancestor date
        '2023-01-02 10:00:00 +0000', // source date  
        '2023-01-03 10:00:00 +0000', // target date
      ];

      // Set up all mocks in sequence
      mockRawCalls.forEach(returnValue => {
        mockGit.raw.mockResolvedValueOnce(returnValue);
      });

      mockShowCalls.forEach(returnValue => {
        mockGit.show.mockResolvedValueOnce(returnValue);
      });

      const result = await service.compareBranches('feature', 'main', {
        conflictAnalysis: false,
        complexityAnalysis: false
      });

      const file = result.files[0];
      expect(file?.hunks).toHaveLength(1);
      expect(file?.hunks[0]?.lines).toHaveLength(5);
      expect(file?.hunks[0]?.lines[1]?.type).toBe('deletion');
      expect(file?.hunks[0]?.lines[2]?.type).toBe('addition');
      expect(file?.additions).toBe(2);
      expect(file?.deletions).toBe(1);
    });
  });

  describe('complexity categorization', () => {
    it('should categorize trivial merges correctly', async () => {
      // Reset all mocks first
      jest.clearAllMocks();
      
      // Mock branch operations first
      mockGit.branch.mockResolvedValue({ current: 'main' } as any);
      
      // Complete mock sequence for trivial complexity test:
      // 1. getAheadBehind: rev-list call
      // 2. getCommonAncestor: merge-base call
      // 3. getFileDiffs: name-status + diff + binary check for the file
      // 4. calculateMergeComplexity: show calls for timestamps, log for authors
      // 5. getTimeline: log calls for timeline
      
      const mockRawCalls = [
        '1\t0', // rev-list for ahead/behind
        'abc123', // merge-base for common ancestor
        'M\tsmall-change.js', // diff --name-status (1 small file)
        '@@ -1,1 +1,1 @@\n-old\n+new', // very small diff
        '', // numstat binary check
        // Complexity analysis operations (minimal values for trivial score)
        '1641027600', // show source timestamp
        '1641031200', // show target timestamp (1 hour later for minimal time span)
        'author1', // single author (minimal diversity)
        // Timeline operations
        '2023-01-01 11:00:00 +0000\nabc123\nfeature small change', // source timeline
        '2023-01-01 12:00:00 +0000\ndef456\nmain commit', // target timeline
      ];

      // Set up all mocks in sequence
      mockRawCalls.forEach(returnValue => {
        mockGit.raw.mockResolvedValueOnce(returnValue);
      });

      const result = await service.compareBranches('feature', 'main', {
        conflictAnalysis: false,
        complexityAnalysis: true
      });

      expect(result.complexity.category).toBe('trivial');
      expect(result.complexity.score).toBeLessThan(20);
    });

    it('should provide appropriate recommendations', async () => {
      // Reset all mocks first
      jest.clearAllMocks();
      
      // Set up consistent mocks for basic git operations
      mockGit.branch.mockResolvedValue({ current: 'main' } as any);
      
      // Create many files to simulate high complexity
      const manyFiles = Array(15).fill(0).map((_, i) => `M\tfile${i}.js`).join('\n');
      
      // Complete mock sequence for high-risk recommendations test:
      // 1. getAheadBehind: rev-list call
      // 2. getCommonAncestor: merge-base call
      // 3. getFileDiffs: name-status + for each file (diff + binary check)
      // 4. calculateMergeComplexity: 2 show calls + log call 
      // 5. getTimeline: merge-base + 3 show calls + 2 rev-list calls
      
      const mockRawCalls = [
        '20\t15', // rev-list for ahead/behind (many commits)
        'abc123', // merge-base for common ancestor
        manyFiles, // diff --name-status (15 files)
      ];
      
      // For each of 15 files: diff content + binary check (30 calls total)
      for (let i = 0; i < 15; i++) {
        mockRawCalls.push(`@@ -1,20 +1,50 @@\n${Array(10).fill(0).map((_, j) => `+added line ${i}-${j}`).join('\n')}\n${Array(10).fill(0).map((_, j) => `-removed line ${i}-${j}`).join('\n')}`);
        mockRawCalls.push(''); // binary check (empty = not binary)
      }
      
      // Complexity analysis - getAuthorDiversity
      mockRawCalls.push(
        Array(10).fill('author').map((a, i) => `${a}${i}`).join('\n') // many authors (10)
      );
      
      // Timeline operations
      mockRawCalls.push(
        'abc123', // merge-base for timeline (called again)
        '5', // rev-list --count for source commits
        '3', // rev-list --count for target commits
      );

      const mockShowCalls = [
        // Complexity analysis - getTimeSpanBetweenBranches (2 calls)
        '1641027600', // show source timestamp 
        '1641200400', // show target timestamp (2 days later)
        // Timeline operations (3 calls)
        '2023-01-01 10:00:00 +0000', // ancestor date
        '2023-01-02 10:00:00 +0000', // source date
        '2023-01-03 10:00:00 +0000', // target date
      ];

      // Set up all mocks in sequence
      mockRawCalls.forEach(returnValue => {
        mockGit.raw.mockResolvedValueOnce(returnValue);
      });

      mockShowCalls.forEach(returnValue => {
        mockGit.show.mockResolvedValueOnce(returnValue);
      });

      const result = await service.compareBranches('feature', 'main'); // Both analyses enabled by default

      expect(result.complexity.category).toBe('high-risk');
      expect(result.complexity.recommendations).toEqual(
        expect.arrayContaining([
          expect.stringContaining('High-risk')
        ])
      );
      
      const hasHighRiskRecommendation = result.complexity.recommendations.some(
        rec => rec.includes('High-risk')
      );
      expect(hasHighRiskRecommendation).toBe(true);
    });

    it('should handle merge conflicts analysis', async () => {
      // Reset all mocks first
      jest.clearAllMocks();
      
      // Set up consistent mocks for basic git operations
      mockGit.branch.mockResolvedValue({ current: 'main' } as any);
      mockGit.checkoutBranch.mockResolvedValue(undefined as any);
      mockGit.reset.mockResolvedValue(undefined as any);
      mockGit.checkout.mockResolvedValue(undefined as any);
      mockGit.deleteLocalBranch.mockResolvedValue(undefined as any);

      // Complete mock sequence for conflict analysis test:
      // 1. getAheadBehind: rev-list
      // 2. getCommonAncestor: merge-base  
      // 3. getFileDiffs: name-status + diff + binary check
      // 4. analyzeConflicts: merge fails with conflict
      // 5. getTimeline: merge-base + 3 show + 2 rev-list
      
      // Set up git.raw calls in exact order
      mockGit.raw
        .mockResolvedValueOnce('0\t1') // getAheadBehind: rev-list 
        .mockResolvedValueOnce('abc123') // getCommonAncestor: merge-base
        .mockResolvedValueOnce('M\tconflicted.js') // getFileDiffs: diff --name-status
        .mockResolvedValueOnce(`@@ -1,3 +1,3 @@\n line1\n-line2\n+line2_modified\n line3`) // getFileHunks: diff content
        .mockResolvedValueOnce('') // isBinaryFile: numstat binary check
        .mockRejectedValueOnce(new Error('CONFLICT (content): Merge conflict in conflicted.js')) // analyzeConflicts: merge fails
        .mockResolvedValueOnce('abc123') // getTimeline: merge-base (called again)
        .mockResolvedValueOnce('5') // getTimeline: rev-list --count for source commits
        .mockResolvedValueOnce('3'); // getTimeline: rev-list --count for target commits

      // Set up git.show calls
      mockGit.show
        .mockResolvedValueOnce('2023-01-01 10:00:00 +0000') // getTimeline: ancestor date
        .mockResolvedValueOnce('2023-01-02 10:00:00 +0000') // getTimeline: source date
        .mockResolvedValueOnce('2023-01-03 10:00:00 +0000'); // getTimeline: target date

      // Mock git.status for getConflictingFiles after the merge fails
      mockGit.status.mockResolvedValueOnce({ conflicted: ['conflicted.js'] } as any);

      const options: ComparisonOptions = {
        conflictAnalysis: true,
        complexityAnalysis: false
      };

      const result = await service.compareBranches('feature', 'main', options);

      // The conflicts analysis should detect the conflict
      expect(result.conflicts.hasConflicts).toBe(true);
      expect(result.conflicts.conflictingFiles).toContain('conflicted.js');
      expect(result.conflicts.severity).toBeDefined();
    });
  });
});
