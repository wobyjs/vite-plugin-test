/// <reference types="node" />
import type { PluginOption, Connect } from 'vite'
import type { IncomingMessage, ServerResponse } from 'http'
import { glob } from 'glob'
import type { TestPluginOptions } from './types'
import chalk from 'chalk'

const html = `
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>chk Example Test Runner</title>
    <!-- <link href="./dist/index.css" rel="stylesheet"> -->
    <link href="./node_modules/@woby/chk/dist/index.css" rel="stylesheet">
</head>

<body>
    <h1 class="text-[2em] pl-4">test.html (configured patterns or ./*.test.(ts|tsx))</h1>
    <div id="test-container"></div>
    <!-- Enabled for debugging -->
    <!-- <script type="module" src="./src/test.tsx"></script> -->
    <script type="module">
        import { runTests, renderTestComponents } from './node_modules/@woby/chk'
        import * as tests from '../index.test'
        renderTestComponents(tests)
        runTests()
    </script>

    {combine}
</body>

</html>
`
export function testPlugin(options: TestPluginOptions = {}): PluginOption {
    const { testHtmlPath = './test.html' } = options

    // Find test files using glob and normalize paths
    // Read chk.json configuration if available, otherwise use default patterns
    let includePatterns: string[] = []
    let excludePatterns: string[] = []
    let htmlIncludePatterns: string[] = []
    let htmlExcludePatterns: string[] = []

    try {
        const fs = require('fs')
        const path = require('path')
        const commentJson = require('comment-json')

        const chkConfigPath = path.join(process.cwd(), 'chk.json')
        if (fs.existsSync(chkConfigPath)) {
            const chkConfigContent = fs.readFileSync(chkConfigPath, 'utf-8')
            const chkConfig = commentJson.parse(chkConfigContent)
            includePatterns = Array.isArray(chkConfig.include) ? chkConfig.include : []
            excludePatterns = Array.isArray(chkConfig.exclude) ? chkConfig.exclude : []
            htmlIncludePatterns = Array.isArray(chkConfig.htmlInclude) ? chkConfig.htmlInclude : []
            htmlExcludePatterns = Array.isArray(chkConfig.htmlExclude) ? chkConfig.htmlExclude : []
        }
        else {
            console.log(chalk.yellow('No chk.json configuration found. Using default patterns. ./**/*.test.{ts,tsx}, ./**/*.spec.*'))
        }
    } catch (error) {
        console.warn('Error reading chk.json configuration:', error)
    }

    // Use options patterns if provided, otherwise use config file patterns, otherwise use default patterns
    if (options.include && options.include.length > 0) {
        includePatterns = options.include
    } else if (includePatterns.length === 0) {
        includePatterns = ['./**/*.test.{ts,tsx}', './**/*.spec.{ts,tsx}']
    }

    if (options.exclude && options.exclude.length > 0) {
        excludePatterns = options.exclude
    }

    if (options.htmlInclude && options.htmlInclude.length > 0) {
        htmlIncludePatterns = options.htmlInclude
    } else if (htmlIncludePatterns.length === 0) {
        htmlIncludePatterns = ['./**/*.test.{htm,html}', './**/*.spec.{htm,html}']
    }

    if (options.htmlExclude && options.htmlExclude.length > 0) {
        htmlExcludePatterns = options.htmlExclude
    }

    // Find test files using the configured or default patterns
    let testFiles: string[] = []
    for (const pattern of includePatterns) {
        const files = glob.sync(pattern, {
            cwd: process.cwd(),
            ignore: excludePatterns.length > 0 ? excludePatterns : undefined
        }).map((file: string) => file.replace(/\\/g, '/'))
        testFiles = [...testFiles, ...files]
    }

    // Remove duplicates
    testFiles = [...new Set(testFiles)]

    // Exclude index.test.ts from the test files list
    testFiles = testFiles.filter(file => !file.endsWith('index.test.ts'))

    console.log("Test files found:", testFiles)

    return {
        name: 'woby-test',
        configureServer(server) {
            // Print the test URL when server is configured
            setTimeout(() => {
                if (server.httpServer) {
                    const address = server.httpServer.address()
                    if (address) {
                        const port = typeof address === 'string' ? address : address.port
                        const host = typeof address === 'string' ? address : address.address
                        const protocol = server.config.server.https ? 'https' : 'http'
                        const hostname = host === '::' || host === '0.0.0.0' ? 'localhost' : host
                        console.log()
                        console.log(`  ${chalk.green('➜')}  Test:    ${chalk.rgb(255, 105, 180)(`${protocol}://${hostname}:${port}/test`)}`)
                        console.log()
                    }
                }
            }, 100) // Small delay to ensure server is ready

            server.middlewares.use(async (req: Connect.IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
                // Handle the test.html file with combined components
                if (req.url === '/test' || req.url === '/test/' || req.url === '/test?') {
                    try {
                        // Read the test.html file
                        const fs = (await import('node:fs')).default
                        const path = (await import('node:path')).default
                        const testHtmlPathResolved = path.join(server.config.root, testHtmlPath)

                        if (fs.existsSync(testHtmlPathResolved))
                            console.log(chalk.yellow(`testHtmlPath: ${testHtmlPathResolved}`))
                        else
                            console.log(chalk.yellow(`${testHtmlPathResolved} not found, use template.`))

                        let testHtmlContent = fs.existsSync(testHtmlPathResolved) ? fs.readFileSync(testHtmlPathResolved, 'utf-8') : html

                        // Check if it contains the {combine} placeholder
                        if (testHtmlContent.includes('{combine}')) {
                            // Find all HTML files using the configured or default patterns
                            let htmlFiles: string[] = []
                            for (const pattern of htmlIncludePatterns) {
                                const files = glob.sync(pattern, {
                                    cwd: server.config.root,
                                    ignore: htmlExcludePatterns.length > 0 ? htmlExcludePatterns : undefined
                                }).map((file: string) => file.replace(/\\/g, '/'))
                                htmlFiles = [...htmlFiles, ...files]
                            }

                            // Remove duplicates
                            htmlFiles = [...new Set(htmlFiles)]

                            let combinedContent = ''

                            // Process each HTML file
                            for (const file of htmlFiles) {
                                const filePath = path.join(server.config.root, file)
                                if (fs.existsSync(filePath)) {
                                    const fileContent = fs.readFileSync(filePath, 'utf-8')

                                    // Extract body content (everything between <body> and </body> or entire file if no body tag)
                                    const bodyMatch = fileContent.match(/<body[^>]*>([\s\S]*)<\/body>/i)
                                    const content = bodyMatch && bodyMatch[1] ? bodyMatch[1].trim() : fileContent.trim()

                                    // Add a header for each component test
                                    const componentName = file.replace(/.*[\/\\]/, '').replace(/\.(html|htm)$/, '')
                                    combinedContent += `\n    <h3 class="text-[1.1em] pl-4 mt-4 font-bold text-white bg-black">HTML file: ${file}</h3>\n`
                                    combinedContent += `    <div class="component-test-container pl-4">\n`
                                    combinedContent += `        ${content}\n`
                                    combinedContent += `    </div>\n`
                                }
                            }

                            // Replace the {combine} placeholder with the combined content
                            testHtmlContent = testHtmlContent.replace('{combine}', combinedContent)

                            // Send the modified HTML content
                            res.setHeader('Content-Type', 'text/html')
                            res.end(testHtmlContent)
                            return
                        }
                    } catch (error) {
                        console.error('Error processing test.html:', error)
                    }
                }

                if (req.url === '/' || req.url === '') {
                    req.url = '/index.html'
                }
                next()
            })
        },

        config() {
            // Write index.test.ts file with export statements for each test file
            try {
                const fs = require('fs')
                const path = require('path')
                const commentJson = require('comment-json')

                // Get the caller directory (where the plugin is being used)
                const callerDir = process.cwd()
                const indexPath = path.join(callerDir, 'index.test.ts')

                // Create export statements for each test file
                // Remove extensions and add ./ prefix
                const exportStatements = testFiles.map((file: string) => {
                    // Remove extension but keep the path
                    const normalizedPath = file.replace(/\.(ts|tsx|js|jsx)$/, '')
                    // Add ./ prefix if not already present
                    const finalPath = normalizedPath.startsWith('./') ? normalizedPath : `./${normalizedPath}`
                    // Create export * as 'name' from 'path' format
                    // const name = finalPath.replace(/\//g, '_').replace(/\./g, '_').replace(/-/g, '_')
                    return `export * as '${finalPath}' from '${finalPath}'`
                }).join('\n')

                // Add header comment
                const header = '// Auto-generated by vite-plugin-test, do not edit manually\n\n'
                const content = header + exportStatements

                // Write the file
                fs.writeFileSync(indexPath, content, 'utf-8')
                console.log(`Generated ${indexPath} with ${testFiles.length} export statements`)

                // Update tsconfig.json to include index.test.ts if it exists
                const tsconfigPath = path.join(callerDir, 'tsconfig.json')
                if (fs.existsSync(tsconfigPath)) {
                    try {
                        const tsconfigContent = fs.readFileSync(tsconfigPath, 'utf-8')
                        const tsconfig = commentJson.parse(tsconfigContent)

                        // Ensure include array exists
                        if (!tsconfig.include) {
                            tsconfig.include = []
                        }

                        // Add index.test.ts to include if not already present
                        if (!tsconfig.include.includes('index.test.ts')) {
                            tsconfig.include.push('index.test.ts')

                            // Write updated tsconfig
                            const updatedTsconfig = commentJson.stringify(tsconfig, null, 2)
                            fs.writeFileSync(tsconfigPath, updatedTsconfig, 'utf-8')
                            console.log('Added index.test.ts to tsconfig.json include array')
                        }
                    } catch (error) {
                        console.error('Error updating tsconfig.json:', error)
                    }
                }
            } catch (error) {
                console.error('Error writing index.test.ts:', error)
            }

            // Return empty define since we're not using global variables anymore
            return {
                define: {}
            }
        }
    }
}