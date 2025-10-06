import * as core from '@actions/core';
import { basename, isAbsolute } from 'path';
import { createClient } from '@supabase/supabase-js';
import { promises as fs } from 'fs';

async function run(): Promise<void> {
  try {
    const bucket = core.getInput('bucket', { required: true });
    const contentTypeInput = core.getInput('content_type');
    const cacheControlInput = core.getInput('cache_control');
    const upsert = core.getInput('upsert') === 'true';
    const filePath = core.getInput('file_path', { required: true });

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY not provided');
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const fullPath = isAbsolute(filePath)
      ? filePath
      : `${process.env.GITHUB_WORKSPACE}/${filePath}`;
    core.debug(`Reading file from: ${fullPath}`);

    const buffer = await fs.readFile(fullPath);
    const objectName = basename(filePath);

    // exactOptionalPropertyTypes 対応
    interface UploadOptions {
      contentType?: string;
      cacheControl?: string;
      upsert: boolean;
    }

    const uploadOptions: UploadOptions = { upsert };
    if (contentTypeInput) uploadOptions.contentType = contentTypeInput;
    if (cacheControlInput) uploadOptions.cacheControl = cacheControlInput;

    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(objectName, buffer, uploadOptions);

    if (error) throw new Error(`Supabase upload error: ${error.message}`);

    core.setOutput('object_key', data?.path || '');
    core.info(`✅ Uploaded: ${data?.path}`);
  } catch (err: unknown) {
    if (err instanceof Error) core.setFailed(err.message);
    else core.setFailed('Unknown error');
  }
}

run();
