package com.gamehub.dto;

import lombok.Data;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LeaderboardEntryDTO {
    private String userId;
    private String username;
    private String avatarUrl;
    private Integer score;
    private Integer rank;
    private Integer gamesPlayed;
}
