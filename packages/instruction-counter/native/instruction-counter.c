// Reads user-space CPU instructions retired by the calling thread, so Reassure can use it as a clock that does not
// depend on machine load. Linux: perf_event_open(). macOS: thread_selfcounts(). Other platforms: unsupported.
// Values are returned as doubles: exact up to 2^53 instructions.
#if defined(__linux__)
#define _GNU_SOURCE
#endif
#include <errno.h>
#include <node_api.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#if defined(__APPLE__)
// Private but exported by libsystem_kernel and usable without root. Type 1 fills {instructions, cycles} for the
// calling thread. Counts include kernel-mode instructions spent on behalf of the thread.
extern int thread_selfcounts(int type, void *buf, size_t nbytes);
#define THSC_CPI 1

static int readThreadInstructions(uint64_t *instructions, char *error, size_t errorSize) {
    uint64_t counts[2] = {0, 0};
    if (thread_selfcounts(THSC_CPI, counts, sizeof(counts)) != 0) {
        snprintf(error, errorSize, "thread_selfcounts failed: %s", strerror(errno));
        return -1;
    }
    *instructions = counts[0];
    return 0;
}

static const char *BACKEND = "darwin:thread_selfcounts";

#elif defined(__linux__)
#include <linux/perf_event.h>
#include <sys/syscall.h>
#include <unistd.h>

// One counter per thread, opened on first read from that thread.
static __thread int threadFd = -1;

static int readThreadInstructions(uint64_t *instructions, char *error, size_t errorSize) {
    if (threadFd < 0) {
        struct perf_event_attr attr;
        memset(&attr, 0, sizeof(attr));
        attr.type = PERF_TYPE_HARDWARE;
        attr.size = sizeof(attr);
        attr.config = PERF_COUNT_HW_INSTRUCTIONS;
        attr.exclude_kernel = 1;
        attr.exclude_hv = 1;
        // pid 0 + cpu -1: the calling thread only, on any CPU.
        threadFd = (int)syscall(SYS_perf_event_open, &attr, 0, -1, -1, 0);
        if (threadFd < 0) {
            snprintf(error, errorSize, "perf_event_open failed: %s (errno %d)", strerror(errno), errno);
            return -1;
        }
    }
    if (read(threadFd, instructions, sizeof(*instructions)) != (ssize_t)sizeof(*instructions)) {
        snprintf(error, errorSize, "reading the instruction counter failed: %s", strerror(errno));
        return -1;
    }
    return 0;
}

static const char *BACKEND = "linux:perf_event_open";

#else
static int readThreadInstructions(uint64_t *instructions, char *error, size_t errorSize) {
    (void)instructions;
    snprintf(error, errorSize, "no user-space instruction counter on this platform");
    return -1;
}

static const char *BACKEND = "unsupported";
#endif

static napi_value ThreadInstructions(napi_env env, napi_callback_info info) {
    (void)info;
    uint64_t instructions = 0;
    char error[256] = {0};
    if (readThreadInstructions(&instructions, error, sizeof(error)) != 0) {
        napi_throw_error(env, "ERR_REASSURE_INSTRUCTION_COUNTER", error);
        return NULL;
    }
    napi_value result;
    napi_create_double(env, (double)instructions, &result);
    return result;
}

static napi_value Backend(napi_env env, napi_callback_info info) {
    (void)info;
    napi_value result;
    napi_create_string_utf8(env, BACKEND, NAPI_AUTO_LENGTH, &result);
    return result;
}

static napi_value Init(napi_env env, napi_value exports) {
    napi_property_descriptor properties[] = {
        {"threadInstructions", NULL, ThreadInstructions, NULL, NULL, NULL, napi_default, NULL},
        {"backend", NULL, Backend, NULL, NULL, NULL, napi_default, NULL},
    };
    napi_define_properties(env, exports, sizeof(properties) / sizeof(properties[0]), properties);
    return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
