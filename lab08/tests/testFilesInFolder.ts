import { desiredMark } from '../../desiredMark.json';
import { DesiredMark } from '../../mark';
import { 
    readFileSync, 
    readdirSync  } from 'fs';
import { join as pathJoin, parse as pathParse} from 'path';
export const sampleDir = "./lab08/samples";

export const testRe = /^(?<mark>[^\.]+)\.(?<name>.*?)($|(?<error>\.Error\.(?<startLine>\d+)?(\.(?<startCol>\d+)((-(?<endLine>\d+)\.)?(?<endCol>\d+))?)?))/;

export function addIntGroup(e: any, groups: {[key: string]: string;}, groupName: string)
{
    if(groups[groupName])
        e[groupName] = parseInt(groups[groupName]);
}

export function testFilesInFolder(folder: string, parseFunc: (source: string)=>any) {

    function* walk(dir: string): IterableIterator<string> {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const e of entries) {
            const full = pathJoin(dir, e.name);
            if (e.isDirectory()) yield* walk(full);
            else yield full;
        }
    }

    for (const filePathString of walk(folder)) {
        const filePath = pathParse(filePathString);

        if (filePath.ext == ".funny") {
            const name = filePath.name.replaceAll(".", " ");
            const sample = readFileSync(filePathString, 'utf-8');
            const m = filePath.base.match(testRe);
            if (m && m.groups) {
                if (m.groups.mark as DesiredMark > desiredMark)
                    test.skip(name, () => { });

                else if (m.groups.error) {
                    var e = {};
                    addIntGroup(e, m.groups, 'startLine');
                    addIntGroup(e, m.groups, 'startCol');
                    addIntGroup(e, m.groups, 'endLine');
                    addIntGroup(e, m.groups, 'endCol');

                    test(name, () => expect(() => parseFunc(sample)).toThrow(
                        expect.objectContaining(e)));
                }
                else
                    test(name, () => expect(() => parseFunc(sample)).not.toThrow());
            }
        }
    }
}
