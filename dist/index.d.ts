import { PluginOption } from 'vite';

interface TestPluginOptions {
    /**
     * Path to test.html file
     * @default './test.html'
     */
    testHtmlPath?: string;
    /**
     * Patterns to include test files
     */
    include?: string[];
    /**
     * Patterns to exclude test files
     */
    exclude?: string[];
    /**
     * Patterns to include HTML test files
     */
    htmlInclude?: string[];
    /**
     * Patterns to exclude HTML test files
     */
    htmlExclude?: string[];
}

declare function testPlugin(options?: TestPluginOptions): PluginOption;

export { type TestPluginOptions, testPlugin as default, testPlugin };
