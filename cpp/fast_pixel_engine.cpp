#include <algorithm>
#include <cmath>
#include <cstdint>
#include <iostream>
#include <stack>
#include <utility>
#include <vector>

extern "C" {

void flood_fill_white_rgba(uint8_t* rgba, int width, int height, int start_x, int start_y, int tolerance) {
    if (!rgba || start_x < 0 || start_x >= width || start_y < 0 || start_y >= height) return;

    const int idx0 = (start_y * width + start_x) * 4;
    const int sr = rgba[idx0], sg = rgba[idx0 + 1], sb = rgba[idx0 + 2];
    const int threshold = tolerance * 3;

    std::vector<uint8_t> visited(static_cast<size_t>(width) * height, 0);
    std::stack<std::pair<int, int>> st;
    st.push({start_x, start_y});

    while (!st.empty()) {
        auto [x, y] = st.top();
        st.pop();

        if (x < 0 || x >= width || y < 0 || y >= height) continue;
        const size_t pos = static_cast<size_t>(y) * width + x;
        if (visited[pos]) continue;
        visited[pos] = 1;

        const size_t i = pos * 4;
        const int diff = std::abs(int(rgba[i]) - sr) +
                         std::abs(int(rgba[i + 1]) - sg) +
                         std::abs(int(rgba[i + 2]) - sb);

        if (diff <= threshold) {
            rgba[i] = 255; rgba[i + 1] = 255; rgba[i + 2] = 255; rgba[i + 3] = 255;
            st.push({x + 1, y}); st.push({x - 1, y}); st.push({x, y + 1}); st.push({x, y - 1});
        }
    }
}

void sharpen_rgba(uint8_t* rgba, int width, int height) {
    if (!rgba || width < 3 || height < 3) return;
    std::vector<uint8_t> src(rgba, rgba + static_cast<size_t>(width) * height * 4);

    for (int y = 1; y < height - 1; ++y) {
        for (int x = 1; x < width - 1; ++x) {
            const size_t idx = (static_cast<size_t>(y) * width + x) * 4;
            for (int c = 0; c < 3; ++c) {
                int val = 5 * src[idx + c]
                        - src[((y - 1) * width + x) * 4 + c]
                        - src[((y + 1) * width + x) * 4 + c]
                        - src[(y * width + (x - 1)) * 4 + c]
                        - src[(y * width + (x + 1)) * 4 + c];
                rgba[idx + c] = static_cast<uint8_t>(std::clamp(val, 0, 255));
            }
        }
    }
}

}

int main() {
    std::cout << "ProPhoto Studio CS6 - C++17 Pixel Engine Initialized.\n";
    return 0;
}
