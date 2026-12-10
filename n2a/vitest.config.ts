import path from 'node:path';
import {defineConfig} from 'vitest/config';
export default defineConfig({resolve:{alias:{'@n2a/phone/time':path.resolve(__dirname,'phone/time.ts'),'@n2a/phone':path.resolve(__dirname,'phone/public.ts'),'@':path.resolve(__dirname,'.')}},test:{include:['tests/**/*.test.ts'],environment:'node'}});
