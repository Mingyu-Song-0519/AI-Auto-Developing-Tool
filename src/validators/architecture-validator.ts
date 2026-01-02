export class ArchitectureValidator {
    /**
     * Validates and potentially corrects a file path to follow Next.js 15 conventions.
     * e.g., src/pages/home.tsx -> src/app/home/page.tsx
     */
    static validatePath(filePath: string): string {
        let corrected = filePath.replace(/\\/g, '/');

        // Rule: Next.js 15 uses App Router (src/app)
        if (corrected.startsWith('src/pages/')) {
            const route = corrected.replace('src/pages/', '').replace(/\.(tsx|ts|jsx|js)$/, '');
            if (route === 'index' || route === '_app' || route === '_document') {
                // Special internal files handling (minimal for now)
                corrected = 'src/app/page.tsx';
            } else {
                // Sanitize route to prevent path traversal - remove ALL ../ sequences and leading slashes
                const sanitizedRoute = route.split('/').filter(segment => segment !== '..' && segment !== '.' && segment !== '').join('/');
                corrected = 'src/app/' + sanitizedRoute + '/page.tsx';
            }
        }

        return corrected;
    }

    /**
     * Basic validation for file naming and structure.
     */
    static isValid(filePath: string): boolean {
        const path = filePath.replace(/\\/g, '/');

        // Check for path traversal attempts - reject any path with .. segments
        const segments = path.split('/');
        if (segments.some(segment => segment === '..')) return false;

        // Check for src/app directory usage
        if (path.includes('/app/') && !path.startsWith('src/app/')) return false;

        return true;
    }
}