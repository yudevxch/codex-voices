// Build against pinned b5907 headers. Private binary pipes, no recorder, server or files.
// Input: number of 16 kHz samples (LE32), language (one byte), PCM16LE.
// Output: one JSON record per request. Hex preserves incomplete UTF-8 token pieces.
#define _WIN32_WINNT 0x0a00
#include <windows.h>
#include <stdio.h>
#include <fcntl.h>
#include <io.h>
#include <stdlib.h>
#ifdef PARAKEET
#include "parakeet.h"
#define API(x) parakeet_##x
#define LIB L"parakeet.dll"
#define STRATEGY PARAKEET_SAMPLING_GREEDY
#else
#include "whisper.h"
#define API(x) whisper_##x
#define LIB L"whisper.dll"
#define STRATEGY WHISPER_SAMPLING_BEAM_SEARCH
#endif
#define SYM1(x) #x
#define SYM(x) SYM1(x)
#define LOAD(x) __typeof__(&API(x)) fn_##x = (__typeof__(&API(x)))GetProcAddress(lib,SYM(API(x))); if(!fn_##x)return 3
static void hex(const char *s) {
    static const char digits[]="0123456789abcdef";
    putchar('"');
    if(s) while(*s){unsigned char c=*s++;putchar(digits[c>>4]);putchar(digits[c&15]);}
    putchar('"');
}
static int16_t pcm[240000];
static float data[240000];
int wmain(int argc, wchar_t **argv) {
    if(argc!=3 || !SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_SYSTEM32|LOAD_LIBRARY_SEARCH_USER_DIRS) ||
       !AddDllDirectory(argv[1]))return 2;
    HMODULE ggml=LoadLibraryW(L"ggml.dll"),lib=LoadLibraryW(LIB);
    char folder[32768],model[32768];
    if(!ggml||!lib||!WideCharToMultiByte(CP_UTF8,0,argv[1],-1,folder,sizeof folder,NULL,NULL)||
        !WideCharToMultiByte(CP_UTF8,0,argv[2],-1,model,sizeof model,NULL,NULL))return 2;
    __typeof__(&ggml_backend_load_all_from_path) backends=(__typeof__(&ggml_backend_load_all_from_path))GetProcAddress(ggml,"ggml_backend_load_all_from_path");
    if(!backends)return 3;
    backends(folder);
    LOAD(context_default_params);LOAD(init_from_file_with_params);LOAD(full_default_params);
    LOAD(full);LOAD(full_n_segments);LOAD(full_get_segment_text);LOAD(full_get_segment_t0);
    LOAD(full_get_segment_t1);LOAD(full_n_tokens);LOAD(full_get_token_p);LOAD(full_get_token_text);LOAD(free);
    struct API(context_params) cfg=fn_context_default_params();
#ifndef PARAKEET
    cfg.flash_attn=true;
#endif
    struct API(context) *ctx=fn_init_from_file_with_params(model,cfg);
    if(!ctx)return 4;
    _setmode(_fileno(stdin),_O_BINARY);
    _setmode(_fileno(stdout),_O_BINARY);
    puts("{\"ready\":true}");fflush(stdout);
    uint32_t n;
    while(fread(&n,4,1,stdin)==1) {
        int l=getchar();
        if(l<0||l>3||n<800||n>240000||fread(pcm,2,n,stdin)!=n)break;
        for(uint32_t i=0;i<n;i++)data[i]=pcm[i]/32768.f;
        SecureZeroMemory(pcm,n*sizeof(*pcm));
        struct API(full_params) p=fn_full_default_params(STRATEGY);
        p.n_threads=6;p.no_context=true;
#ifndef PARAKEET
        const char *langs[]={"auto","ru","uk","en"};
        p.language=langs[l];p.print_progress=false;p.print_realtime=false;
        p.print_timestamps=false;p.beam_search.beam_size=5;p.greedy.best_of=5;
#endif
        int rc=fn_full(ctx,p,data,n);
        SecureZeroMemory(data,n*sizeof(*data));
        if(rc)break;
        printf("{\"rows\":[");
        for(int i=0;i<fn_full_n_segments(ctx);i++) {
            if(i)putchar(',');
            printf("[%lld,%lld,", (long long)fn_full_get_segment_t0(ctx,i),(long long)fn_full_get_segment_t1(ctx,i));
            hex(fn_full_get_segment_text(ctx,i));printf(",[");
            for(int j=0;j<fn_full_n_tokens(ctx,i);j++){
                if(j)putchar(',');
                float prob=fn_full_get_token_p(ctx,i,j);
                printf("[%g,",prob>=0&&prob<=1?prob:-1);
                hex(fn_full_get_token_text(ctx,i,j));putchar(']');
            }
            printf("]]");
        }
        puts("]}");fflush(stdout);
    }
    fn_free(ctx);
    return 0;
}
