// Starts the embedded Node (nodejs-mobile). Only one Node instance per process; it runs on a thread created by the caller.
#include <jni.h>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#include "node.h"

extern "C" JNIEXPORT jint JNICALL
Java_app_voxlin_shell_NodeRunner_startNode(JNIEnv *env, jobject, jobjectArray args) {
    jsize n = env->GetArrayLength(args);
    std::vector<std::string> v;
    size_t total = 0;
    for (jsize i = 0; i < n; i++) {
        jstring s = (jstring) env->GetObjectArrayElement(args, i);
        const char *c = env->GetStringUTFChars(s, nullptr);
        v.emplace_back(c);
        total += strlen(c) + 1;
        env->ReleaseStringUTFChars(s, c);
    }
    // node::Start wants argv in one contiguous buffer it may rewrite.
    char *buf = (char *) calloc(total + 1, 1);
    std::vector<char *> argv;
    char *p = buf;
    for (auto &s : v) { memcpy(p, s.c_str(), s.size() + 1); argv.push_back(p); p += s.size() + 1; }
    return node::Start((int) argv.size(), argv.data());
}
