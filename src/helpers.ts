/*
    Parcel - UNOFFICIAL file generator for the Skunkscraft Updater
    Copyright 2026 Ian Ward

    Licensed under the Apache License, Version 2.0 (the "License");
    you may not use this file except in compliance with the License.
    You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

    Unless required by applicable law or agreed to in writing, software
    distributed under the License is distributed on an "AS IS" BASIS,
    WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
    See the License for the specific language governing permissions and
    limitations under the License.
 */

import {DefaultArtifactClient} from '@actions/artifact';
import * as core from '@actions/core';
import {crc32} from 'node:zlib';
import {copyFile, createReadStream, createWriteStream, rm} from 'node:fs';
import {ZipArchive} from 'archiver';

const artifact = new DefaultArtifactClient();

export function fileMove(src: string, dest: string) {
    core.debug(`Copying ${src} to ${dest}`);

    copyFile(
        src,
        dest,
        (err) => {
            if (err) throw err;
        }
    );

    rm(src, (err) => {
        if (err) throw err;
    });
}

/**
 * Upload a file as an artifact
 *
 * @param name Name to show up under the artifacts section
 * @param paths Path to file
 */
export async function uploadFile(name: string, paths: string[]) {
    const {id, size} = await artifact.uploadArtifact(name, paths, <string>process.env.GITHUB_WORKSPACE);

    core.debug(`Created artifact with id: ${id} (bytes: ${size})`);
}

/**
 * Calculates the checksum & relevant file size from a file
 *
 * @param fp File path
 */
export async function calcCrc32(fp: string): Promise<number> {
    let checksum: number = 0;
    // the updater supposedly only reads the first 64 KiB when calculating checksums
    const stream = createReadStream(fp, {highWaterMark: 65536});

    for await (const chunk of stream) {
        checksum = crc32(chunk, checksum);
    }

    core.debug(`Calculated crc32 checksum for ${fp}: ${checksum}`);
    return checksum;
}

export async function compressDir(in_fp: string, out_fp: string): Promise<void> {
    const stream = createWriteStream(out_fp);
    const archive = new ZipArchive({
        zlib: {level: 9},
    });

    archive.on("warning", function (err) {
        if (err.code === "ENOENT") {
            core.warning(err.message);
        } else {
            throw err;
        }
    });

    archive.on("error", function (err: any) {
        throw err;
    });

    archive.pipe(stream);

    await archive
        .directory(in_fp, false)
        .finalize();
}